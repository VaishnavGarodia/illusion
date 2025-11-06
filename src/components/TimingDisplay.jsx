// src/components/TimingDisplay.jsx
import React from "react";
import { View, Text, ScrollView, Button, StyleSheet } from "react-native";
import { formatTime } from "../utils/formatUtils";

/**
 * Component for displaying timing metrics
 */
const TimingDisplay = ({
  timingStats,
  segmentStats,
  ttsMeasurementInProgress,
  onClearTimingStats,
}) => {
  if (timingStats.length === 0) return null;

  return (
    <View style={styles.timingContainer}>
      <View style={styles.timingHeaderRow}>
        <Text style={styles.timingLabel}>Component Handoff Times:</Text>
        <Button title="Clear" onPress={onClearTimingStats} color="#808080" />
      </View>
      <ScrollView style={styles.timingScroll}>
        <View style={styles.timingHeaderRow}>
          <Text style={[styles.timingCell, styles.timingHeader, { flex: 0.6 }]}>
            ID
          </Text>
          <Text style={[styles.timingCell, styles.timingHeader, { flex: 1.2 }]}>
            STT
          </Text>
          <Text style={[styles.timingCell, styles.timingHeader, { flex: 1.2 }]}>
            LLM
          </Text>
          <Text style={[styles.timingCell, styles.timingHeader, { flex: 1.2 }]}>
            TTS
          </Text>
          <Text style={[styles.timingCell, styles.timingHeader, { flex: 1.2 }]}>
            Total
          </Text>
        </View>
        {timingStats.map((stat, index) => (
          <View key={index} style={styles.timingRow}>
            <Text style={[styles.timingCell, { flex: 0.6 }]}>{stat.id}</Text>
            <Text style={[styles.timingCell, { flex: 1.2 }]}>
              {formatTime(stat.sttDuration)}
            </Text>
            <Text style={[styles.timingCell, { flex: 1.2 }]}>
              {formatTime(stat.llmDuration)}
            </Text>
            <Text style={[styles.timingCell, { flex: 1.2 }]}>
              {stat.ttsDuration > 0
                ? formatTime(stat.ttsDuration)
                : segmentStats.length > 0 && ttsMeasurementInProgress
                ? formatTime(segmentStats[0].playbackDelay)
                : "Waiting..."}
            </Text>
            <Text style={[styles.timingCell, { flex: 1.2 }]}>
              {stat.totalLatency > 0 ? formatTime(stat.totalLatency) : "-"}
            </Text>
          </View>
        ))}

        {/* Transaction Details Section */}
        <TransactionDetails timingStats={timingStats} />

        {/* TTS Segment Stats Section */}
        {segmentStats.length > 0 && (
          <SegmentDetails segmentStats={segmentStats} />
        )}
      </ScrollView>
    </View>
  );
};

/**
 * Transaction Details subcomponent
 */
const TransactionDetails = ({ timingStats }) => {
  if (timingStats.length === 0) return null;

  const latestStat = timingStats[timingStats.length - 1];

  return (
    <>
      <View style={styles.segmentHeader}>
        <Text style={styles.segmentHeaderText}>
          Transaction Details (Latest):
        </Text>
      </View>

      <View style={styles.detailContainer}>
        <Text style={styles.detailLabel}>STT:</Text>
        <Text style={styles.detailValue}>
          {formatTime(latestStat.sttDuration)}
          <Text style={styles.detailNote}>(stop → transcript)</Text>
        </Text>
      </View>

      <View style={styles.detailContainer}>
        <Text style={styles.detailLabel}>Transcript:</Text>
        <Text style={styles.detailValue} numberOfLines={1} ellipsizeMode="tail">
          {latestStat.transcript}
        </Text>
      </View>

      {latestStat.llmDuration > 0 && (
        <>
          <View style={styles.detailContainer}>
            <Text style={styles.detailLabel}>LLM:</Text>
            <Text style={styles.detailValue}>
              {formatTime(latestStat.llmDuration)}
              <Text style={styles.detailNote}>(transcript → response)</Text>
            </Text>
          </View>

          <View style={styles.detailContainer}>
            <Text style={styles.detailLabel}>Response:</Text>
            <Text
              style={styles.detailValue}
              numberOfLines={1}
              ellipsizeMode="tail"
            >
              {latestStat.response}
            </Text>
          </View>
        </>
      )}

      {latestStat.ttsDuration > 0 && (
        <View style={styles.detailContainer}>
          <Text style={styles.detailLabel}>TTS:</Text>
          <Text style={styles.detailValue}>
            {formatTime(latestStat.ttsDuration)}
            <Text style={styles.detailNote}>(text → first sound)</Text>
          </Text>
        </View>
      )}

      <View style={styles.detailContainer}>
        <Text style={styles.detailLabel}>Total Pipeline:</Text>
        <Text style={[styles.detailValue, styles.totalValue]}>
          {formatTime(latestStat.totalLatency)}
        </Text>
      </View>
    </>
  );
};

/**
 * Segment Details subcomponent
 */
const SegmentDetails = ({ segmentStats }) => {
  return (
    <>
      <View style={styles.segmentHeader}>
        <Text style={styles.segmentHeaderText}>TTS Segments (Current):</Text>
      </View>
      <View style={styles.timingHeaderRow}>
        <Text style={[styles.timingCell, styles.timingHeader, { flex: 0.5 }]}>
          Seg
        </Text>
        <Text style={[styles.timingCell, styles.timingHeader, { flex: 1.5 }]}>
          Text
        </Text>
        <Text style={[styles.timingCell, styles.timingHeader, { flex: 1 }]}>
          Process
        </Text>
        <Text style={[styles.timingCell, styles.timingHeader, { flex: 1 }]}>
          Delay
        </Text>
      </View>
      {segmentStats.map((seg, idx) => (
        <View key={`seg-${idx}`} style={styles.timingRow}>
          <Text style={[styles.timingCell, { flex: 0.5 }]}>{seg.id + 1}</Text>
          <Text
            style={[styles.timingCell, { flex: 1.5 }]}
            numberOfLines={1}
            ellipsizeMode="tail"
          >
            {seg.text?.substring(0, 12) || "-"}
            {seg.text?.length > 12 ? "..." : ""}
          </Text>
          <Text style={[styles.timingCell, { flex: 1 }]}>
            {formatTime(seg.generationTime)}
          </Text>
          <Text style={[styles.timingCell, { flex: 1 }]}>
            {formatTime(seg.playbackDelay)}
          </Text>
        </View>
      ))}
    </>
  );
};

const styles = StyleSheet.create({
  timingContainer: {
    width: "100%",
    marginVertical: 5,
    maxHeight: 320,
    borderWidth: 1,
    borderColor: "#FFD700",
    borderRadius: 8,
    padding: 10,
    backgroundColor: "#16213e",
  },
  timingHeaderRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    marginBottom: 5,
  },
  timingLabel: {
    fontWeight: "bold",
    color: "#e1e1e1",
  },
  timingScroll: {
    maxHeight: 270,
  },
  timingRow: {
    flexDirection: "row",
    borderBottomWidth: 1,
    borderBottomColor: "#333",
    paddingVertical: 4,
  },
  timingCell: {
    color: "#e1e1e1",
    paddingHorizontal: 2,
  },
  timingHeader: {
    fontWeight: "bold",
    color: "#FFD700",
  },
  segmentHeader: {
    marginTop: 10,
    paddingVertical: 5,
    borderTopWidth: 1,
    borderTopColor: "#FFD700",
  },
  segmentHeaderText: {
    fontWeight: "bold",
    color: "#FFD700",
  },
  detailContainer: {
    flexDirection: "row",
    marginVertical: 2,
    paddingVertical: 2,
  },
  detailLabel: {
    fontWeight: "bold",
    width: 120,
    color: "#e1e1e1",
  },
  detailValue: {
    flex: 1,
    color: "#e1e1e1",
  },
  detailNote: {
    fontSize: 12,
    fontStyle: "italic",
    color: "#aaa",
    marginLeft: 4,
  },
  totalValue: {
    fontWeight: "bold",
    color: "#FFD700",
  },
});

export default TimingDisplay;
