import { initializeApp } from 'firebase/app';
import { getAuth } from 'firebase/auth';
import { getFirestore, doc, getDocFromServer } from 'firebase/firestore';
import firebaseConfig from '../firebase-applet-config.json';

console.log('Initializing Firebase with Project ID:', firebaseConfig.projectId);
console.log('Using Firestore Database ID:', firebaseConfig.firestoreDatabaseId);

const app = initializeApp(firebaseConfig);
export const db = getFirestore(app, firebaseConfig.firestoreDatabaseId);
export const auth = getAuth();

async function testConnection() {
  try {
    // Try to fetch a non-existent document just to test the connection
    await getDocFromServer(doc(db, '_test_connection_', 'ping'));
    console.log('Firestore connection test successful (online).');
  } catch (error) {
    if (error instanceof Error && error.message.includes('the client is offline')) {
      console.error("Firestore connection failed: The client is offline. Please check your Firebase configuration and ensure the database is provisioned.");
    } else {
      console.warn('Firestore connection test returned an expected error (likely document not found), but connection is active:', error);
    }
  }
}

testConnection();
