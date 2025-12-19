import { Routes, Route } from "react-router-dom"; // Pastikan import ini ada
import Home from "./Home";
import Navbar from "./components/Navbar"; // Ubah path jadi begini
import AdminDashboard from "./components/AdminDashboard"; // Import Dashboard Admin
import "./styles.css"; // Ubah path css jadi begini

function App() {
  return (
    <>
      <Navbar />
      <Routes>
        <Route path="/" element={<Home />} />
        <Route path="/admin" element={<AdminDashboard />} />
      </Routes>
    </>
  );
}

export default App;