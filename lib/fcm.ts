import { messaging, db } from "./firebaseClient";
import { getToken, onMessage } from "firebase/messaging";
import { doc, updateDoc, arrayUnion, setDoc } from "firebase/firestore";

// Put your VAPID key here (replace below)
const VAPID_KEY = "BFP6yBqgFsza7pa7J1cY3ExpDVBJZ9gWY0OTrdgJ0htGlU0aIcKYpNuqygQYc6RRYxrMknGAWRccbfUtKCnMmZE";

export async function requestNotificationPermission(userId: string) {
  if (!messaging) {
    console.warn("FCM not supported on this browser");
    return null;
  }

  const permission = await Notification.requestPermission();

  if (permission !== "granted") {
    console.log("Notification permission not granted");
    return null;
  }

  try {
    const token = await getToken(messaging, { vapidKey: VAPID_KEY });

    if (!token) return null;

    const userRef = doc(db, "users", userId);

    // Add token to user's tokens array
    await updateDoc(userRef, {
      tokens: arrayUnion(token),
    }).catch(async () => {
      await setDoc(
        userRef,
        { tokens: [token] },
        { merge: true }
      );
    });

    return token;
  } catch (error) {
    console.error("Error getting FCM token:", error);
    return null;
  }
}

export function listenToForegroundMessages() {
  if (!messaging) return;

  onMessage(messaging, (payload) => {
    console.log("Foreground message:", payload);
    alert(`📢 ${payload.notification?.title}`);
  });
}
