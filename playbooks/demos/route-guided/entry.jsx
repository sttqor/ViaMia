// Демо вкладки «Маршрут» с гидом на настоящих стилях приложения.
// Сборка: node playbooks/demos/route-guided/build.mjs
import { createRoot } from "react-dom/client";
import "../../../src/index.css";
import "../../../src/screens.css";
import "../../../src/booking/booking.css";
import "./proposed.css";
import { GuidedRoute } from "./GuidedRoute.jsx";

createRoot(document.getElementById("root")).render(<GuidedRoute />);
