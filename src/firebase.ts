import { initializeApp } from "firebase/app";
import {
  GoogleAuthProvider,
  browserLocalPersistence,
  getAuth,
  getRedirectResult,
  onAuthStateChanged,
  setPersistence,
  signInWithPopup,
  signInWithRedirect,
  signOut,
  type User,
} from "firebase/auth";
import {
  doc,
  enableNetwork,
  getDocFromServer,
  initializeFirestore,
} from "firebase/firestore";
import firebaseConfig from "../firebase-applet-config.json";

const app = initializeApp(firebaseConfig);
export const db = initializeFirestore(
  app,
  {
    experimentalForceLongPolling: true,
    ignoreUndefinedProperties: true,
  },
  firebaseConfig.firestoreDatabaseId
);
export const auth = getAuth(app);
export { enableNetwork, onAuthStateChanged };

// Ensure auth session persists across reloads and complete any redirect sign-in on standalone mobile/PWA
void setPersistence(auth, browserLocalPersistence).catch(() => {});
void getRedirectResult(auth).catch((err) => {
  const code = (err as { code?: string })?.code;
  if (code) console.error("Firebase redirect sign-in error:", code, err);
});

const googleProvider = new GoogleAuthProvider();
googleProvider.setCustomParameters({ prompt: "select_account" });

export enum OperationType {
  CREATE = "create",
  UPDATE = "update",
  DELETE = "delete",
  LIST = "list",
  GET = "get",
  WRITE = "write",
}

export interface FirestoreErrorInfo {
  error: string;
  operationType: OperationType;
  path: string | null;
  authInfo: {
    userId?: string | null;
    email?: string | null;
    emailVerified?: boolean | null;
    isAnonymous?: boolean | null;
    tenantId?: string | null;
    providerInfo?: {
      providerId?: string | null;
      email?: string | null;
    }[];
  };
}

export function handleFirestoreError(
  error: unknown,
  operationType: OperationType,
  path: string | null
): never {
  const errInfo: FirestoreErrorInfo = {
    error: error instanceof Error ? error.message : String(error),
    authInfo: {
      userId: auth.currentUser?.uid,
      email: auth.currentUser?.email,
      emailVerified: auth.currentUser?.emailVerified,
      isAnonymous: auth.currentUser?.isAnonymous,
      tenantId: auth.currentUser?.tenantId,
      providerInfo:
        auth.currentUser?.providerData?.map((provider: { providerId: string; email: string | null }) => ({
          providerId: provider.providerId,
          email: provider.email,
        })) || [],
    },
    operationType,
    path,
  };
  console.error("Firestore Error: ", JSON.stringify(errInfo));
  throw new Error(JSON.stringify(errInfo));
}

async function testConnection() {
  if (typeof navigator !== "undefined" && navigator.onLine === false) return;
  for (let attempt = 0; attempt < 2; attempt++) {
    try {
      await getDocFromServer(doc(db, "test", "connection"));
      return;
    } catch (error) {
      const msg = error instanceof Error ? error.message : String(error);
      const isOffline = msg.includes("the client is offline") || msg.includes("unavailable");
      if (!isOffline) return;
      if (attempt === 0) {
        await enableNetwork(db).catch(() => {});
        await new Promise((r) => setTimeout(r, 900));
        continue;
      }
      console.error("Please check your Firebase configuration.");
    }
  }
}
void testConnection();

let inFlightSignIn: Promise<User | null> | null = null;

function isInsideIframe(): boolean {
  try {
    return typeof window !== "undefined" && window.self !== window.top;
  } catch {
    return true;
  }
}

export async function signInWithGoogle(): Promise<User | null> {
  if (inFlightSignIn) return inFlightSignIn;

  inFlightSignIn = (async () => {
    try {
      const result = await signInWithPopup(auth, googleProvider);
      return result.user;
    } catch (err) {
      const code = (err as { code?: string })?.code || "";
      console.error("Google sign-in error:", code, err);

      if (code === "auth/unauthorized-domain") {
        const host = typeof window !== "undefined" ? window.location.hostname : "this domain";
        throw new Error(
          `Domain not authorized (${host}). Add "${host}" in Firebase Console → Authentication → Settings → Authorized domains.`
        );
      }

      if (
        (code === "auth/popup-blocked" ||
          code === "auth/operation-not-supported-in-this-environment") &&
        !isInsideIframe()
      ) {
        await signInWithRedirect(auth, googleProvider);
        return null;
      }

      if (code === "auth/popup-blocked") {
        throw new Error(
          "Pop-up blocked by browser. Allow pop-ups for this site (or open the app in a full browser tab) and try again."
        );
      }
      if (code === "auth/popup-closed-by-user") {
        throw new Error("Google sign-in window closed before finishing. Tap Sign In again.");
      }
      if (code === "auth/cancelled-popup-request") {
        throw new Error("A sign-in window is already open. Finish or close it and try once.");
      }
      if (code === "auth/network-request-failed") {
        throw new Error("Network error during Google sign-in. Check your connection and try again.");
      }
      throw new Error(
        code
          ? `Google sign-in failed (${code}). Try again.`
          : "Google sign-in could not be completed. Try again."
      );
    } finally {
      inFlightSignIn = null;
    }
  })();

  return inFlightSignIn;
}

export async function signOutGoogle(): Promise<void> {
  await signOut(auth);
}
