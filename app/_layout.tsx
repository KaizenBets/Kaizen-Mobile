import { useCameraPermissions, useMicrophonePermissions } from 'expo-camera';
import * as FileSystem from 'expo-file-system';
import { useEffect, useRef, useState } from "react";
import { ActivityIndicator, Share, Text, View } from "react-native";
import WebView from "react-native-webview";

export default function Index() {
  const [cameraPermission, requestCameraPermission] = useCameraPermissions();
  const [microphonePermission, requestMicrophonePermission] = useMicrophonePermissions();
  const [isLoading, setIsLoading] = useState(true);
  const webViewRef = useRef<WebView>(null);

  const handleDownload = async (base64Data: string) => {
    try {
      // Create a temporary file
      const filename = 'download.norma';
      const fileUri = `${FileSystem.documentDirectory}${filename}`;
      
      // Write the base64 data to a file
      await FileSystem.writeAsStringAsync(fileUri, base64Data, {
        encoding: FileSystem.EncodingType.Base64,
      });

      // Share the file
      await Share.share({
        url: fileUri,
        message: 'Save .norma file'
      });
    } catch (error) {
      console.error('Download error:', error);
    }
  };

  const injectedJavaScript = `
    (function() {
      // Override the default download behavior
      document.addEventListener('click', async function(e) {
        const link = e.target.closest('a');
        if (link && link.href.startsWith('blob:')) {
          e.preventDefault();
          try {
            const response = await fetch(link.href);
            const blob = await response.blob();
            const reader = new FileReader();
            reader.onloadend = function() {
              const base64data = reader.result.split(',')[1];
              window.ReactNativeWebView.postMessage(JSON.stringify({
                type: 'download',
                data: base64data
              }));
            };
            reader.readAsDataURL(blob);
          } catch (error) {
            console.error('Download error:', error);
          }
        }
      }, true);
    })();
  `;

  useEffect(() => {
    (async () => {
      try {
        // Request both camera and microphone permissions
        const [cameraResult, microphoneResult] = await Promise.all([
          requestCameraPermission(),
          requestMicrophonePermission()
        ]);

        if (!cameraResult.granted || !microphoneResult.granted) {
          console.log('Camera or microphone permission not granted');
        }
        
        setIsLoading(false);
      } catch (error) {
        console.error('Error requesting permissions:', error);
        setIsLoading(false);
      }
    })();
  }, []);

  if (isLoading) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#000' }}>
        <ActivityIndicator color={'white'} size="large" />
      </View>
    );
  }

  if (!cameraPermission?.granted || !microphonePermission?.granted) {
    return (
      <View style={{ flex: 1, justifyContent: 'center', alignItems: 'center', backgroundColor: '#000' }}>
        <Text style={{ color: 'white', textAlign: 'center', padding: 20 }}>
          Camera and microphone permissions are required to use this app. Please grant permissions in your device settings.
        </Text>
      </View>
    );
  }

  return (
    <View style={{ flex: 1, backgroundColor: '#000' }}>
      <WebView
        ref={webViewRef}
        source={{
          uri: "https://kaizen.mootbing.dev",
        }}
        style={{
          flex: 1,
          width: "100%",
          height: "100%"
        }}
        mediaPlaybackRequiresUserAction={false}
        allowsInlineMediaPlayback
        javaScriptEnabled
        domStorageEnabled
        injectedJavaScript={injectedJavaScript}
        onMessage={(event) => {
          try {
            const message = JSON.parse(event.nativeEvent.data);
            if (message.type === 'download') {
              handleDownload(message.data);
            }
          } catch (error) {
            console.error('Error processing message:', error);
          }
        }}
      />
    </View>
  );
}