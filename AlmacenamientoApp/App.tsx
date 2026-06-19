import React, { useState } from 'react';
import {ActivityIndicator,Alert,Image,ScrollView,StyleSheet,Text,TouchableOpacity,View,} from 'react-native';

import * as ImagePicker from 'expo-image-picker';
import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import { decode } from 'base64-arraybuffer';

import { supabase } from './lib/storageClient';

type SelectedFile = {
  uri: string;
  name: string;
  mimeType: string;
};

export default function HomeScreen() {
  const [selectedImage, setSelectedImage] = useState<SelectedFile | null>(null);
  const [selectedDocument, setSelectedDocument] = useState<SelectedFile | null>(null);
  const [isUploading, setIsUploading] = useState(false);
  const [message, setMessage] = useState('');

  const pickImage = async () => {
    try {
      const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();

      if (!permission.granted) {
        Alert.alert(
          'Permiso requerido',
          'Necesitas permitir acceso a la galería para seleccionar una imagen.'
        );
        return;
      }

      const result = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ['images'],
        allowsEditing: true,
        quality: 0.8,
      });

      if (!result.canceled) {
        const asset = result.assets[0];

        setSelectedImage({
          uri: asset.uri,
          name: asset.fileName ?? `imagen_${Date.now()}.jpg`,
          mimeType: asset.mimeType ?? 'image/jpeg',
        });

        setMessage('');
      }
    } catch (error) {
      console.log(error);
      setMessage('Error al seleccionar la imagen.');
    }
  };

  const pickDocument = async () => {
    try {
      const result = await DocumentPicker.getDocumentAsync({
        type: '*/*',
        copyToCacheDirectory: true,
      });

      if (!result.canceled) {
        const asset = result.assets[0];

        setSelectedDocument({
          uri: asset.uri,
          name: asset.name ?? `archivo_${Date.now()}`,
          mimeType: asset.mimeType ?? 'application/octet-stream',
        });

        setMessage('');
      }
    } catch (error) {
      console.log(error);
      setMessage('Error al seleccionar el archivo.');
    }
  };

    const uploadSingleFile = async (file: SelectedFile, folder: string) => {
    const base64 = await FileSystem.readAsStringAsync(file.uri, {
        encoding: FileSystem.EncodingType.Base64,
    });

    const arrayBuffer = decode(base64);

    const cleanName = file.name.replace(/[^a-zA-Z0-9._-]/g, '_');
    const uniqueFileName = `${Date.now()}_${cleanName}`;
    const filePath = `${folder}/${uniqueFileName}`;

    const { error } = await supabase.storage
        .from('uploads')
        .upload(filePath, arrayBuffer, {
        contentType: file.mimeType,
        upsert: false,
        });

    if (error) {
        throw error;
    }

    return filePath;
    };

  const uploadFiles = async () => {
    if (!selectedImage && !selectedDocument) {
      setMessage('Primero selecciona una imagen o un archivo.');
      return;
    }

    setIsUploading(true);
    setMessage('');

    try {
      const uploadedFiles: string[] = [];

      if (selectedImage) {
        const imagePath = await uploadSingleFile(selectedImage, 'imagenes');
        uploadedFiles.push(imagePath);
      }

      if (selectedDocument) {
        const documentPath = await uploadSingleFile(selectedDocument, 'archivos');
        uploadedFiles.push(documentPath);
      }

      setMessage(`Subida exitosa: ${uploadedFiles.join(', ')}`);
      Alert.alert('Éxito', 'Los archivos se subieron correctamente.');
    } catch (error: any) {
      console.log(error);
      setMessage(error.message ?? 'Ocurrió un error al subir los archivos.');
    } finally {
      setIsUploading(false);
    }
  };

  return (
    <ScrollView contentContainerStyle={styles.container}>
      <Text style={styles.title}>Almacenamiento en la Nube</Text>

      <Text style={styles.subtitle}>
        Selecciona una imagen y un archivo para subirlos a Supabase Storage.
      </Text>

      <TouchableOpacity style={styles.button} onPress={pickImage}>
        <Text style={styles.buttonText}>Seleccionar imagen</Text>
      </TouchableOpacity>

      {selectedImage && (
        <View style={styles.previewContainer}>
          <Image source={{ uri: selectedImage.uri }} style={styles.imagePreview} />
          <Text style={styles.fileName}>{selectedImage.name}</Text>
        </View>
      )}

      <TouchableOpacity style={styles.secondaryButton} onPress={pickDocument}>
        <Text style={styles.buttonText}>Seleccionar archivo</Text>
      </TouchableOpacity>

      {selectedDocument && (
        <View style={styles.fileBox}>
          <Text style={styles.fileLabel}>Archivo seleccionado:</Text>
          <Text style={styles.fileName}>{selectedDocument.name}</Text>
        </View>
      )}

      <TouchableOpacity
        style={[
          styles.uploadButton,
          isUploading && styles.disabledButton,
        ]}
        onPress={uploadFiles}
        disabled={isUploading}
      >
        {isUploading ? (
          <ActivityIndicator color="#fff" />
        ) : (
          <Text style={styles.buttonText}>Subir al servicio</Text>
        )}
      </TouchableOpacity>

      {message !== '' && (
        <Text style={styles.message}>{message}</Text>
      )}
    </ScrollView>
  );
}

const styles = StyleSheet.create({
  container: {
    flexGrow: 1,
    padding: 24,
    backgroundColor: '#f4f7fb',
    alignItems: 'center',
    justifyContent: 'center',
  },
  title: {
    fontSize: 26,
    fontWeight: 'bold',
    color: '#1f4e79',
    textAlign: 'center',
    marginBottom: 10,
  },
  subtitle: {
    fontSize: 15,
    color: '#555',
    textAlign: 'center',
    marginBottom: 30,
  },
  button: {
    backgroundColor: '#1f4e79',
    width: '100%',
    padding: 15,
    borderRadius: 12,
    alignItems: 'center',
    marginBottom: 15,
  },
  secondaryButton: {
    backgroundColor: '#3b7ea1',
    width: '100%',
    padding: 15,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 20,
    marginBottom: 15,
  },
  uploadButton: {
    backgroundColor: '#1b7f3a',
    width: '100%',
    padding: 15,
    borderRadius: 12,
    alignItems: 'center',
    marginTop: 25,
  },
  disabledButton: {
    opacity: 0.7,
  },
  buttonText: {
    color: '#fff',
    fontSize: 16,
    fontWeight: 'bold',
  },
  previewContainer: {
    alignItems: 'center',
    marginTop: 10,
  },
  imagePreview: {
    width: 180,
    height: 180,
    borderRadius: 12,
    resizeMode: 'cover',
    marginBottom: 10,
  },
  fileBox: {
    width: '100%',
    backgroundColor: '#fff',
    padding: 15,
    borderRadius: 12,
    borderWidth: 1,
    borderColor: '#ddd',
  },
  fileLabel: {
    fontWeight: 'bold',
    marginBottom: 5,
    color: '#333',
  },
  fileName: {
    color: '#333',
    textAlign: 'center',
  },
  message: {
    marginTop: 20,
    fontSize: 14,
    color: '#333',
    textAlign: 'center',
  },
});