// ios/AudioManager.swift

import Foundation
import AVFoundation
import Starscream

@objcMembers
public class SwiftAudioManager: NSObject {
    private var socket: WebSocket?
    private var audioEngine = AVAudioEngine()
    private var transcriptionCallback: ((String) -> Void)?
    private var isConnected = false
    private let sampleRate: Double = 44100
    private let bufferSize: AVAudioFrameCount = 1024
    
    /// Sets up the audio manager with a callback function to handle transcriptions.
    public func setup(callback: @escaping (String) -> Void) {
        print("Setting up audio manager")
        self.transcriptionCallback = callback
        setupAudioSession()
        setupWebSocket()
        setupAudioEngine()
    }
    
    /// Configures the audio session to allow recording and playback, sets sample rate, and activates the session.
    private func setupAudioSession() {
        let session = AVAudioSession.sharedInstance()
        do {
            try session.setCategory(.playAndRecord, mode: .measurement, options: [.defaultToSpeaker, .allowBluetooth])
            try session.setPreferredSampleRate(sampleRate)
            try session.setPreferredIOBufferDuration(Double(bufferSize) / sampleRate)
            try session.setActive(true)
            print("Audio session configured successfully")
        } catch {
            print("Failed to setup audio session: \(error)")
        }
    }
    
    /// Initializes a WebSocket connection to stream audio data for transcription.
    private func setupWebSocket() {
        print("Setting up WebSocket")
        var request = URLRequest(url: URL(string: "wss://api.deepgram.com/v1/listen?model=nova-3&encoding=linear16&sample_rate=44100&channels=1&punctuate=true&utterances=true")!)
        request.timeoutInterval = 30
        request.setValue("Token 8522aad6561b19a50099a50c46d2444da870c7f2", forHTTPHeaderField: "Authorization")
        
        socket = WebSocket(request: request)
        socket?.delegate = self
        socket?.connect()
        print("WebSocket connection initiated")
    }
    
    /// Configures the audio engine, sets up an input tap, and prepares audio data for transmission.
    private func setupAudioEngine() {
        print("Setting up audio engine")
        let input = audioEngine.inputNode
        let inputFormat = input.outputFormat(forBus: 0)
        
        let format = AVAudioFormat(commonFormat: .pcmFormatInt16,
                                   sampleRate: sampleRate,
                                   channels: 1,
                                   interleaved: true)!
        
        let converter = AVAudioConverter(from: inputFormat, to: format)
        
        input.installTap(onBus: 0, bufferSize: bufferSize, format: inputFormat) { [weak self] buffer, time in
            guard let self = self, self.isConnected else {
                print("Audio buffer received but not connected")
                return
            }
            
            print("Audio buffer received")
            
            if inputFormat.sampleRate != self.sampleRate {
                guard let convertedBuffer = self.convert(buffer: buffer, using: converter!) else {
                    print("Failed to convert buffer")
                    return
                }
                self.sendAudioData(self.convertBufferToPCM(convertedBuffer))
            } else {
                self.sendAudioData(self.convertBufferToPCM(buffer))
            }
        }
        print("Audio engine setup complete")
    }
    
    /// Converts an audio buffer to the desired format using an AVAudioConverter.
    private func convert(buffer: AVAudioPCMBuffer, using converter: AVAudioConverter) -> AVAudioPCMBuffer? {
        print("Converting buffer")
        guard let outputBuffer = AVAudioPCMBuffer(pcmFormat: converter.outputFormat,
                                                  frameCapacity: AVAudioFrameCount(buffer.frameLength)) else {
            print("Failed to create output buffer")
            return nil
        }
        
        var error: NSError?
        let inputBlock: AVAudioConverterInputBlock = { inNumPackets, outStatus in
            outStatus.pointee = .haveData
            return buffer
        }
        
        converter.convert(to: outputBuffer, error: &error, withInputFrom: inputBlock)
        if let error = error {
            print("Conversion error: \(error)")
            return nil
        }
        print("Buffer converted successfully")
        return outputBuffer
    }
    
    /// Converts an AVAudioPCMBuffer into raw PCM Data.
    private func convertBufferToPCM(_ buffer: AVAudioPCMBuffer) -> Data? {
        print("Converting buffer to PCM")
        guard let ptr = buffer.int16ChannelData?[0] else {
            print("Failed to get channel data")
            return nil
        }
        print("Buffer converted to PCM")
        return Data(bytes: ptr, count: Int(buffer.frameLength * 2))
    }
    
    /// Sends raw audio data via the WebSocket connection.
    private func sendAudioData(_ data: Data?) {
        guard let data = data else {
            print("No data to send")
            return
        }
        print("Sending audio data: \(data.count) bytes")
        socket?.write(data: data)
    }
    
    /// Starts the audio transcription process by initiating the audio engine.
    public func startTranscription(_ error: NSErrorPointer) {
        do {
            try audioEngine.start()
            print("Audio engine started")
        } catch {
            print("Error starting audio engine: \(error)")
        }
    }
    
    /// Stops the audio transcription process, removes input taps, and disconnects WebSocket.
    public func stopTranscription() {
        audioEngine.stop()
        audioEngine.inputNode.removeTap(onBus: 0)
        socket?.disconnect()
        print("Audio engine stopped and WebSocket disconnected")
    }
}

// MARK: - WebSocketDelegate
extension SwiftAudioManager: WebSocketDelegate {
    /// Handles WebSocket events such as connection status, received messages, and errors.
    public func didReceive(event: WebSocketEvent, client: WebSocketClient) {
        print("WebSocket event received: \(event)")
        switch event {
        case .connected(_):
            isConnected = true
            print("WebSocket is connected")
            
        case .disconnected(let reason, let code):
            isConnected = false
            print("WebSocket is disconnected: \(reason) with code: \(code)")
            
        case .text(let string):
            print("Received text: \(string)")
            if let data = string.data(using: .utf8),
               let json = try? JSONSerialization.jsonObject(with: data, options: []) as? [String: Any],
               let channel = json["channel"] as? [String: Any],
               let alternatives = channel["alternatives"] as? [[String: Any]],
               let transcript = alternatives.first?["transcript"] as? String {
                DispatchQueue.main.async {
                    self.transcriptionCallback?(transcript)
                }
                print("Received transcript: \(transcript)")
            }
            
        case .binary(let data):
            print("Received binary data: \(data.count) bytes")
            
        case .ping(_):
            print("Ping received") 
            
        case .pong(_):
            print("Pong received")
            
        case .viabilityChanged(let isViable):
            print("Viability changed: \(isViable)")
            
        case .reconnectSuggested(let shouldReconnect):
            print("Reconnect suggested: \(shouldReconnect)")
            
        case .cancelled:
            isConnected = false
            print("WebSocket connection cancelled")
            
        case .error(let error):
            isConnected = false
            print("WebSocket encountered an error: \(String(describing: error))")
        @unknown default:
            print("Unknown WebSocket event")
        }
    }
}
