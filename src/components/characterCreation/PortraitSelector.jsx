import React from "react";
import {
  View,
  Text,
  ScrollView,
  TouchableOpacity,
  Image,
  StyleSheet,
} from "react-native";
import mixpanel from "../../services/mixpanelService"; // Adjust path

const PortraitSelector = ({
  portraits,
  selectedImage,
  onSelectImage,
  styles, // Use styles from parent
}) => {
  return (
    <View style={styles.sectionContainer}>
      <Text style={styles.sectionTitle}>Select Character Portrait</Text>
      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        style={styles.characterSelector}
      >
        {portraits.map((image) => (
          <TouchableOpacity
            key={image.id}
            style={[
              styles.characterCard,
              selectedImage?.id === image.id && styles.characterCardActive,
            ]}
            onPress={() => {
              onSelectImage(image);
              mixpanel.track("Select Character Portrait", {
                imageId: image.id,
              });
            }}
          >
            <Image
              source={{ uri: image.image_url }}
              style={styles.characterCardImage}
            />
          </TouchableOpacity>
        ))}
      </ScrollView>
    </View>
  );
};

export default PortraitSelector;
