// Everything you are likely to change lives in this file.
window.DHD = {
  // Paste the web config from your Firebase project between the braces.
  // While apiKey is empty the site runs in test mode and saves scores on this device only.
  FIREBASE: {
    apiKey: "AIzaSyBNdY28B7KpZmoGHZkcMzAmGCpVHEg4rGc",
    authDomain: "daryl-halls-daily.firebaseapp.com",
    projectId: "daryl-halls-daily",
    appId: "1:636699273124:web:45ad0530ce78958a00c331"
  },

  // A new day starts at midnight in this time zone.
  TIME_ZONE: "America/New_York",
  // The date of puzzle number 1.
  FIRST_DAY: "2026-12-29",
  // Krillion's own numbering, used to file pasted results under the right day.
  KRILLION_ANCHOR: { number: 167, date: "2026-12-29" },

  Games: {}
};
