#import "AudioManager.h"
#import "Illusion-Swift.h"

@interface AudioManager ()
@property (nonatomic, strong) SwiftAudioManager *swiftAudioManager;
@end

@implementation AudioManager

RCT_EXPORT_MODULE();

- (NSArray<NSString *> *)supportedEvents {
    return @[@"onTranscriptionUpdate"];
}

- (instancetype)init {
    self = [super init];
    if (self) {
        _swiftAudioManager = [[SwiftAudioManager alloc] init];
        NSLog(@"📱 AudioManager initialized");
    }
    return self;
}

+ (BOOL)requiresMainQueueSetup {
    return YES;
}

RCT_EXPORT_METHOD(startTranscription:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject)
{
    NSLog(@"▶️ startTranscription called from JS");
    dispatch_async(dispatch_get_main_queue(), ^{
        __weak typeof(self) weakSelf = self;
        [self.swiftAudioManager setupWithCallback:^(NSString *transcript) {
            NSLog(@"🗣 Bridge received transcript: %@", transcript);
            [weakSelf sendEventWithName:@"onTranscriptionUpdate" body:@{@"transcript": transcript}];
        }];
        
        NSError *error;
        [self.swiftAudioManager startTranscription:&error];
        
        if (error) {
            NSLog(@"❌ Error starting transcription: %@", error);
            reject(@"transcription_error", @"Failed to start transcription", error);
        } else {
            NSLog(@"✅ Transcription started successfully");
            resolve(@YES);
        }
    });
}

RCT_EXPORT_METHOD(stopTranscription:(RCTPromiseResolveBlock)resolve
                  rejecter:(RCTPromiseRejectBlock)reject)
{
    NSLog(@"⏹ stopTranscription called from JS");
    dispatch_async(dispatch_get_main_queue(), ^{
        [self.swiftAudioManager stopTranscription];
        NSLog(@"✅ Transcription stopped successfully");
        resolve(@YES);
    });
}

- (void)startObserving {
    NSLog(@"👀 Started observing events");
}

- (void)stopObserving {
    NSLog(@"🚫 Stopped observing events");
}

@end
