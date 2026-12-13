/// <reference types="vite/client" />
import { createRoot } from "react-dom/client";
import { BouquetExperience } from "../app/BouquetExperience";
import "../app/globals.css";

const root = document.getElementById("root");

if (!root) {
  throw new Error("Missing application root");
}

createRoot(root).render(<BouquetExperience base={import.meta.env.BASE_URL} />);
