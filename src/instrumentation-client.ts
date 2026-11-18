import { installRandomUUIDPolyfill } from "@/lib/auth/crypto-random-uuid";

installRandomUUIDPolyfill(globalThis.crypto);
