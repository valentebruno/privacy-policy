// CloudKit Web Services API tokens (read-only, public database). Create them in CloudKit Console:
// iCloud.com.brunovalente.walletcard › Settings › Tokens & Keys › New API Token, Allowed Origins:
// https://valentebruno.github.io. They only allow reading public cards, so they are safe to publish.
window.CARD_CONFIG = {
  container: "iCloud.com.brunovalente.walletcard",
  tokens: { production: "", development: "" },
  appStoreURL: ""
};
