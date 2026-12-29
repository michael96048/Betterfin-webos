import "./styles.css";
import { startApp } from "./app";
import { submitAutoErrorReport } from "./api/betterfinApi";

window.addEventListener("error", (event) => {
  void submitAutoErrorReport(event.error || event.message);
});

window.addEventListener("unhandledrejection", (event) => {
  void submitAutoErrorReport(event.reason);
});

const root = document.getElementById("app");
if (!root) {
  throw new Error("Betterfin could not start.");
}

startApp(root);
