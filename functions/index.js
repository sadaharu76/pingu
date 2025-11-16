const functions = require("firebase-functions");
const admin = require("firebase-admin");

admin.initializeApp();

const db = admin.firestore();

exports.sendNoticeNotification = functions.firestore
  .document("notices/{noticeId}")
  .onCreate(async (snap, context) => {
    const notice = snap.data();

    const usersSnapshot = await db.collection("users").get();
    let tokens = [];

    usersSnapshot.forEach((doc) => {
      const userTokens = doc.data().tokens || [];
      tokens.push(...userTokens);
    });

    tokens = [...new Set(tokens)]; // remove duplicates

    if (tokens.length === 0) {
      console.log("No FCM tokens to send notifications.");
      return null;
    }

    const message = {
      notification: {
        title: "New Notice in Pingu",
        body: notice.message.slice(0, 100),
      },
      tokens: tokens,
    };

    try {
      const response = await admin.messaging().sendMulticast(message);
      console.log("Push sent:", response);
    } catch (error) {
      console.error("Error sending push:", error);
    }

    return null;
  });
