import { useState } from "react";
import Layout from "./components/Layout";
import HomePage from "./pages/public/HomePage";

export default function App() {
  const [notice, setNotice] = useState("");

  const openConsultation = () => {
    setNotice(
      "Sign-in and appointment booking will be connected once the consultation feature is built."
    );
    document.getElementById("appointment")?.scrollIntoView({ behavior: "smooth" });
  };

  return (
    <Layout
      onSignIn={openConsultation}
      notice={notice}
      onDismissNotice={() => setNotice("")}
    >
      <HomePage onOpenBooking={openConsultation} />
    </Layout>
  );
}
