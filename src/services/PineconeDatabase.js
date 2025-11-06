// src/services/PineconeDatabase.js

import fetchWithRetry from "../utils/fetchWithRetry";

// For security, store your API keys in a .env file and use a library like react-native-config
const OPENAI_API_KEY = "";

const PINECONE_API_KEY = "";
const PINECONE_ENVIRONMENT = "us-east-1"; // Updated to match the serverless region
const PINECONE_INDEX_NAME = "illusion";

/**
 * Generate an embedding for a piece of text using OpenAI Embeddings endpoint.
 * Using text-embedding-3-small for 1024 dimension vectors to match Pinecone
 */
export async function generateEmbedding(text) {
  const openAIUrl = "https://api.openai.com/v1/embeddings";
  const model = "text-embedding-3-small"; // Produces 1024D vectors to match Pinecone

  try {
    console.log(`Generating embedding for text: "${text.substring(0, 30)}..."`);
    console.log(
      `Using model: ${model}, API key length: ${OPENAI_API_KEY.length}`
    );

    const requestBody = {
      input: text,
      model: model,
      dimensions: 1024, // Explicitly request 1024 dimensions
    };

    console.log(
      "Request body prepared:",
      JSON.stringify(requestBody).substring(0, 100) + "..."
    );

    const response = await fetchWithRetry(openAIUrl, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        Authorization: `Bearer ${OPENAI_API_KEY}`,
      },
      body: JSON.stringify(requestBody),
    });

    console.log(`OpenAI API response status: ${response.status}`);

    if (!response.ok) {
      const errorMsg = await response.text();
      console.error(
        `OpenAI embedding API error: Status ${response.status}, Response: ${errorMsg}`
      );
      throw new Error(`OpenAI embedding error: ${errorMsg}`);
    }

    const data = await response.json();
    console.log("Received response from OpenAI API");

    // Embedding is usually returned under data[0].embedding
    const embedding = data?.data?.[0]?.embedding;
    if (!embedding) {
      console.error(
        "No embedding in response:",
        JSON.stringify(data).substring(0, 200)
      );
      throw new Error("No embedding returned from OpenAI");
    }

    console.log(`Embedding generated with dimensions: ${embedding.length}`);

    // Verify dimensions match what Pinecone expects
    if (embedding.length !== 1024) {
      console.warn(
        `WARNING: Generated embedding has ${embedding.length} dimensions, but Pinecone expects 1024.`
      );
    }

    return embedding;
  } catch (err) {
    console.error("Error generating embedding:", err);
    console.error("Error stack:", err.stack);
    throw err;
  }
}

// --- Pinecone config ---
const pineconeBaseUrl = `https://illusion-v7jo9ju.svc.aped-4627-b74a.pinecone.io`;

/**
 * Test the connection to Pinecone
 * @returns {Promise<boolean>} Whether the connection was successful
 */
export async function testPineconeConnection() {
  try {
    console.log("Testing Pinecone connection...");
    // Try to describe the index to test the connection
    const url = `${pineconeBaseUrl}/describe_index_stats`;

    const res = await fetchWithRetry(url, {
      method: "GET",
      headers: getPineconeHeaders(),
    });

    if (!res.ok) {
      const errorText = await res.text();
      console.error(`Pinecone connection error (${res.status}): ${errorText}`);
      return false;
    }

    const data = await res.json();
    console.log("Pinecone connection successful. Index stats:", data);
    return true;
  } catch (error) {
    console.error("Failed to connect to Pinecone:", error);
    return false;
  }
}

function getPineconeHeaders() {
  return {
    "Content-Type": "application/json",
    "Api-Key": PINECONE_API_KEY,
  };
}

/**
 * Upsert vectors into Pinecone
 * @param {Array} vectors - each item: { id: string, values: number[], metadata?: object }
 * @param {string} namespace - optional, if you want to group vectors
 */
export async function upsertVectors(vectors, namespace = "") {
  // Ensure vectors have the correct format and dimensions
  vectors = vectors.map((vector) => {
    // Ensure ID is a string
    const id = String(vector.id);

    // Ensure metadata is properly formatted
    const metadata = vector.metadata || {};

    // Ensure vector values are the correct length (1024 for Pinecone)
    const values = vector.values;
    if (values.length !== 1024) {
      throw new Error(
        `Vector dimension mismatch: Got ${values.length}, expected 1024.`
      );
    }

    return { id, values, metadata };
  });

  const url = `${pineconeBaseUrl}/vectors/upsert`;
  const body = JSON.stringify({
    vectors,
    namespace,
  });

  try {
    console.log(
      `Sending ${vectors.length} vectors to Pinecone (each with ${vectors[0].values.length} dimensions)`
    );

    // Log the first few values of the first vector for debugging
    console.log("First vector sample values:", vectors[0].values.slice(0, 5));

    const res = await fetchWithRetry(url, {
      method: "POST",
      headers: getPineconeHeaders(),
      body,
    });

    if (!res.ok) {
      const errorText = await res.text();
      console.error("Pinecone error response:", errorText);
      throw new Error(`Pinecone upsert error (${res.status}): ${errorText}`);
    }

    const result = await res.json();
    console.log("Upsert result:", result);
    return result;
  } catch (err) {
    console.error("Error upserting vectors:", err);
    console.error("Error details:", err.message);
    throw err;
  }
}

/**
 * 4) Query Pinecone for nearest vectors given a query embedding
 * @param {number[]} queryVector - The embedding array to search with
 * @param {number} topK - Number of results
 * @param {string} namespace - optional
 */
export async function queryVectors(queryVector, topK = 5, namespace = "") {
  const url = `${pineconeBaseUrl}/query`;
  const body = JSON.stringify({
    vector: queryVector,
    topK,
    includeMetadata: true,
    namespace,
  });

  try {
    const res = await fetchWithRetry(url, {
      method: "POST",
      headers: getPineconeHeaders(),
      body,
    });
    if (!res.ok) {
      const errorText = await res.text();
      throw new Error(`Pinecone query error (${res.status}): ${errorText}`);
    }

    const data = await res.json();
    console.log("Query result:", data);
    return data;
  } catch (err) {
    console.error("Error querying Pinecone:", err);
    throw err;
  }
}
/**
 * Complete pipeline to process text and store it in Pinecone
 * @param {string} text - Text to process and store
 * @param {Object} metadataObject - Object of metadata key-value pairs to store with the vector
 * @param {string} namespace - Optional namespace in Pinecone
 * @returns {Object} Result of the operation
 */
export async function processAndStoreText(
  text,
  metadataObject = {},
  namespace = ""
) {
  try {
    // Always generate a unique ID
    const uniqueId = `doc-${new Date().toISOString()}`;

    console.log(`Processing text for ID: ${uniqueId}`);

    // Step 1: Generate embedding for the text
    console.log("Generating embedding...");
    const embedding = await generateEmbedding(text);
    console.log(
      `Successfully generated embedding (${embedding.length} dimensions)`
    );

    // Step 2: Format the vector data for Pinecone
    const vector = {
      id: uniqueId,
      values: embedding,
      metadata: {
        text: text, // Store the original text as metadata for reference
        ...metadataObject, // Store the custom metadata object
        timestamp: new Date().toISOString(), // Add timestamp
      },
    };

    // Step 3: Store the vector in Pinecone
    console.log(
      `Upserting vector to Pinecone (namespace: ${namespace || "default"})`
    );
    const result = await upsertVectors([vector], namespace);
    console.log("Successfully stored vector in Pinecone:", result);

    return {
      success: true,
      id: uniqueId,
      dimensions: embedding.length,
      result: result,
    };
  } catch (error) {
    console.error("Error in text processing pipeline:", error);
    return {
      success: false,
      error: error.message,
      id: uniqueId,
    };
  }
}

/**
 * Search for similar texts based on a query and metadata filters
 * @param {string} queryText - The text to search with
 * @param {Object} metadataFilterObject - Object of metadata key-value pairs to filter results
 * @param {number} topK - Number of results to return
 * @param {string} namespace - Optional namespace to search in
 * @returns {Array} Array of original text strings
 */
export async function searchSimilarTexts(
  queryText,
  metadataFilterObject = {},
  topK = 5,
  namespace = ""
) {
  console.log("==== Starting searchSimilarTexts ====");
  try {
    console.log(
      `Searching for text similar to: "${queryText.substring(
        0,
        50
      )}..." with metadata filters: ${JSON.stringify(metadataFilterObject)}`
    );

    // Step 1: Generate embedding for the query text
    console.log("About to call generateEmbedding...");
    try {
      const queryEmbedding = await generateEmbedding(queryText);
      console.log(
        "Successfully generated embedding, length:",
        queryEmbedding.length
      );

      // Step 2: Query Pinecone for similar vectors
      console.log(
        `Querying Pinecone with topK=${topK}, namespace="${namespace}"`
      );

      const searchResults = await queryVectors(queryEmbedding, topK, namespace);
      console.log("Pinecone query successful");

      // Log the raw search results to inspect the metadata
      if (searchResults.matches && searchResults.matches.length > 0) {
        console.log(
          `Found ${searchResults.matches.length} matches from Pinecone`
        );
      } else {
        console.log("No matches found in Pinecone");
        return [];
      }

      // Step 3: Format and filter the results based on metadata
      const texts = searchResults.matches
        .filter((match) => {
          const matchMetadata = match.metadata || {};
          // Check if all metadata fields in the query are present and match in the database entry
          return Object.entries(metadataFilterObject).every(
            ([key, value]) => matchMetadata[key] === value
          );
        })
        .map((match) => match.metadata?.text || "No text available");

      console.log(`Found ${texts.length} similar texts with metadata filters`);

      // Return only the array of original text inputs
      return texts;
    } catch (embeddingError) {
      console.error(
        "Error in embedding or Pinecone query step:",
        embeddingError
      );
      console.error("Error stack:", embeddingError.stack);
      throw embeddingError;
    }
  } catch (error) {
    console.error("Error in searchSimilarTexts:", error);
    console.error("Error details:", error.message);
    console.error("Error stack:", error.stack);
    // Return empty array instead of throwing to make function more resilient
    return [];
  } finally {
    console.log("==== Completed searchSimilarTexts ====");
  }
}
