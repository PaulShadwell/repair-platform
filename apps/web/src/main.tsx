import { StrictMode } from "react";
import { createRoot } from "react-dom/client";
import "./index.css";
import "./i18n";
import App from "./App.tsx";
import { PhoneUploadPage } from "./pages/PhoneUploadPage.tsx";

// /p/<token>: the page a phone opens after scanning a QR code on the laptop. It needs no login,
// so it is rendered on its own, outside the app shell.
const phoneToken = window.location.pathname.match(/^\/p\/([A-Za-z0-9_-]{16,})\/?$/)?.[1];

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    {phoneToken ? <PhoneUploadPage token={phoneToken} /> : <App />}
  </StrictMode>,
);
