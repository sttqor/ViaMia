import { Linking, Share } from "react-native";
import { SUPPORT_EMAIL } from "../../src/privacy-text";

// «Написать в поддержку» — почта с нашим адресом, как src/MailLink.jsx. Почты на телефоне нет — лист, где адрес можно скопировать.
export const writeSupport = (subject) =>
  Linking.openURL(`mailto:${SUPPORT_EMAIL}${subject ? `?subject=${encodeURIComponent(subject)}` : ""}`).catch(() => Share.share({ message: SUPPORT_EMAIL }).catch(() => {}));
