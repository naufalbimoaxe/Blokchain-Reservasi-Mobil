import { useEffect, useState } from "react";
import { ethers } from "ethers";
import contractABI from '../ABI/abi.json';

// ⚠️ Pastikan ini alamat kontrak TERBARU kamu dari Ganache
const contractAddress = "0xa8Ea6fa88C6A587b4da940CB35ce0C15751b6D5A"; 

function AdminDashboard() {
  const [bookings, setBookings] = useState([]);
  const [loading, setLoading] = useState(true);
  const [isOwner, setIsOwner] = useState(false);
  const [currentAccount, setCurrentAccount] = useState("");
  
  // State untuk Validator Hash
  const [inputHash, setInputHash] = useState("");
  const [searchResult, setSearchResult] = useState(null); 

  const getContract = () => {
    const provider = new ethers.providers.Web3Provider(window.ethereum);
    const signer = provider.getSigner();
    return new ethers.Contract(contractAddress, contractABI, signer);
  };

  // --- FITUR 1: CARI DATA DARI HASH ---
  const handleSearchHash = async () => {
    try {
      // PENCEGAHAN ERROR: Cek jika input kosong atau N/A
      if(!inputHash || inputHash === "N/A" || inputHash === "Hash not found") {
        setSearchResult({ status: "invalid", msg: "⚠️ Please enter a valid hash (0x...)" });
        return;
      }
      
      setSearchResult({ status: "loading", msg: "Searching blockchain..." });

      const provider = new ethers.providers.Web3Provider(window.ethereum);
      const receipt = await provider.getTransactionReceipt(inputHash);

      if (!receipt) {
        setSearchResult({ status: "invalid", msg: "❌ Hash Not Found" });
        return;
      }

      if (receipt.status === 0) {
        setSearchResult({ status: "invalid", msg: "❌ Transaction Failed (Reverted)" });
        return;
      }

      // Decode Event Log
      const iface = new ethers.utils.Interface(contractABI);
      let foundEvent = null;
      
      for (const log of receipt.logs) {
        try {
            const parsedLog = iface.parseLog(log);
            if(parsedLog.name === "CarBooked") {
                foundEvent = parsedLog;
                break;
            }
        } catch (e) { continue; }
      }

      if (foundEvent) {
          const args = foundEvent.args;
          // Cek apakah event punya data nama (kontrak baru) atau tidak (kontrak lama)
          const fullName = args.name ? `${args.name} ${args.lastName}` : "Unknown (Old Data)";
          
          setSearchResult({
              status: "found",
              msg: "✅ DATA FOUND!",
              data: {
                  renter: args.renter,
                  name: fullName, 
                  carType: args.carType,
                  pickUp: new Date(args.pickUpDate.toNumber() * 1000).toLocaleDateString(),
                  dropOff: new Date(args.dropOffDate.toNumber() * 1000).toLocaleDateString(),
                  block: receipt.blockNumber
              }
          });
      } else {
          setSearchResult({ status: "invalid", msg: "⚠️ Valid Transaction but no Booking Data." });
      }

    } catch (error) {
      console.error(error);
      setSearchResult({ status: "invalid", msg: "❌ Error reading hash format" });
    }
  };

  // --- LOGIKA UTAMA ---
  const checkOwnerAndFetch = async () => {
    try {
      if (!window.ethereum) return;
      const provider = new ethers.providers.Web3Provider(window.ethereum);
      const signer = provider.getSigner();
      const contract = new ethers.Contract(contractAddress, contractABI, signer);

      const accounts = await window.ethereum.request({ method: 'eth_accounts' });
      const currentAddr = accounts[0];
      setCurrentAccount(currentAddr);

      // Cek Owner (Gunakan try-catch agar tidak blank jika fungsi owner tidak ada)
      try {
        const ownerAddr = await contract.owner();
        if (currentAddr.toLowerCase() !== ownerAddr.toLowerCase()) {
            setIsOwner(false);
            setLoading(false); 
            return; 
        }
        setIsOwner(true);
      } catch (err) {
          console.log("Fungsi owner tidak ditemukan di kontrak, mode bypass.");
          setIsOwner(true); // Bypass jika kontrak lama tidak punya fungsi owner
      }

      // Fetch Data Tabel
      const countBig = await contract.reservationCount();
      const count = countBig.toNumber();
      
      // Ambil SEMUA event CarBooked
      const eventFilter = contract.filters.CarBooked();
      const events = await contract.queryFilter(eventFilter);

      let items = [];
      for (let i = 0; i < count; i++) {
        const reservation = await contract.reservations(i);
        
        // --- PERBAIKAN LOGIKA HASH ---
        // Ambil event berdasarkan urutan index (Array Index), BUKAN mencocokkan ID.
        // Karena reservationCount naik 0, 1, 2... dan Event juga keluar urut 0, 1, 2...
        const relevantEvent = events[i]; 
        
        const txHash = relevantEvent ? relevantEvent.transactionHash : "N/A";
        
        // Handle Nama (Kompatibel dengan kontrak lama & baru)
        let renterName = "Unknown User";
        if (relevantEvent && relevantEvent.args.name) {
             renterName = `${relevantEvent.args.name} ${relevantEvent.args.lastName}`;
        }

        if (reservation.renter !== "0x0000000000000000000000000000000000000000") {
            items.push({
              id: i,
              renter: reservation.renter,
              name: renterName,
              carType: reservation.carType,
              pickUp: new Date(reservation.pickUpDate.toNumber() * 1000).toLocaleDateString(),
              dropOff: new Date(reservation.dropOffDate.toNumber() * 1000).toLocaleDateString(),
              confirmed: reservation.confirmed,
              hash: txHash
            });
        }
      }
      setBookings(items);
      setLoading(false);

    } catch (error) {
      console.error("Error:", error);
      setLoading(false);
    }
  };

  const handleConfirm = async (id) => {
    try {
      const contract = getContract();
      const tx = await contract.confirmReservation(id);
      await tx.wait();
      alert(`Reservation ID ${id} Confirmed!`);
      checkOwnerAndFetch(); 
    } catch (error) {
      alert("Failed/Rejected");
    }
  };

  useEffect(() => {
    checkOwnerAndFetch();
    if (window.ethereum) {
        window.ethereum.on('accountsChanged', () => {
            window.location.reload(); 
        });
    }
  }, []);

  if (!loading && !isOwner) {
    return (
      <section className="pick-section" style={{ minHeight: "80vh", display: "flex", alignItems: "center", justifyContent: "center" }}>
        <div className="container" style={{ textAlign: "center" }}>
           <h2 style={{ color: "#721c24" }}>Access Denied</h2>
           <p>Only Contract Owner can view this page.</p>
        </div>
      </section>
    );
  }

  return (
    <section className="pick-section">
      <div className="container">
        <div className="pick-container__title">
            <div style={{ backgroundColor: "#d4edda", color: "#155724", padding: "10px", borderRadius: "5px", marginBottom: "20px", fontSize: "1.4rem" }}>
                ✅ Admin Mode: {currentAccount}
            </div>
            <h2>Admin Dashboard</h2>
        </div>

        {/* --- HASH SEARCH --- */}
        <div style={{ backgroundColor: "#f0f4f8", padding: "30px", borderRadius: "10px", marginBottom: "40px", border: "1px solid #ccd7e6" }}>
            <h3 style={{fontSize: "2rem", marginBottom: "1rem", color: "#1A3B5C"}}>🔎 Search Booking by Hash</h3>
            <div style={{display: "flex", justifyContent: "center", gap: "10px", marginBottom: "20px"}}>
                <input 
                    type="text" 
                    placeholder="Paste Transaction Hash here..." 
                    value={inputHash}
                    onChange={(e) => setInputHash(e.target.value)}
                    style={{padding: "12px", width: "50%", borderRadius: "5px", border: "1px solid #ccc", fontSize: "1.4rem"}}
                />
                <button onClick={handleSearchHash} className="colored-button" style={{padding: "12px 25px", border:"none", borderRadius:"5px", cursor:"pointer", fontSize: "1.4rem"}}>
                    Find Details
                </button>
            </div>

            {searchResult && (
                <div style={{
                    padding: "20px", borderRadius: "8px", maxWidth: "600px", margin: "0 auto",
                    backgroundColor: searchResult.status === "found" ? "white" : "#ffeeba",
                    border: searchResult.status === "found" ? "2px solid #28a745" : "1px solid #ffc107",
                    boxShadow: "0 4px 6px rgba(0,0,0,0.1)", textAlign: "left"
                }}>
                    <h4 style={{fontSize: "1.8rem", marginBottom: "10px", borderBottom: "1px solid #eee", paddingBottom: "10px"}}>
                        {searchResult.msg}
                    </h4>
                    
                    {searchResult.status === "found" && (
                        <div style={{display: "grid", gridTemplateColumns: "1fr 2fr", gap: "10px", fontSize: "1.5rem"}}>
                            <strong>👤 Name:</strong> <span>{searchResult.data.name}</span>
                            <strong>🚗 Car:</strong> <span>{searchResult.data.carType}</span>
                            <strong>📅 Pick Up:</strong> <span>{searchResult.data.pickUp}</span>
                            <strong>📅 Drop Off:</strong> <span>{searchResult.data.dropOff}</span>
                            <strong>👛 Wallet:</strong> <span style={{fontFamily: "monospace", fontSize: "1.3rem"}}>{searchResult.data.renter}</span>
                            <strong>🔗 Block:</strong> <span>#{searchResult.data.block}</span>
                        </div>
                    )}
                </div>
            )}
        </div>

        {/* --- TABEL DATA --- */}
        <div style={{ overflowX: "auto" }}>
            <table style={{ width: "100%", borderCollapse: "collapse", fontSize: "1.4rem" }}>
              <thead>
                <tr style={{ backgroundColor: "#1A3B5C", color: "white", textAlign: "left" }}>
                  <th style={{ padding: "12px" }}>ID</th>
                  <th style={{ padding: "12px" }}>Tx Hash</th>
                  <th style={{ padding: "12px" }}>Name</th>
                  <th style={{ padding: "12px" }}>Car</th>
                  <th style={{ padding: "12px" }}>Status</th>
                  <th style={{ padding: "12px" }}>Action</th>
                </tr>
              </thead>
              <tbody>
                {bookings.map((item) => (
                  <tr key={item.id} style={{ borderBottom: "1px solid #ddd" }}>
                    <td style={{ padding: "12px" }}>{item.id}</td>
                    
                    {/* HASH LINK YANG AMAN */}
                    <td style={{ padding: "12px" }}>
                        {item.hash !== "N/A" ? (
                            <span 
                                style={{ color: "blue", cursor: "pointer", textDecoration: "underline" }} 
                                onClick={() => {
                                    setInputHash(item.hash);
                                    window.scrollTo({top: 150, behavior: 'smooth'});
                                }}
                            >
                                {item.hash.substring(0, 10)}...
                            </span>
                        ) : (
                            <span style={{color: "#999"}}>N/A</span>
                        )}
                    </td>

                    <td style={{ padding: "12px" }}>
                        <strong>{item.name}</strong><br/>
                        <span style={{fontSize:"1.1rem", color:"#777"}}>{item.renter.substring(0,6)}...</span>
                    </td>
                    <td style={{ padding: "12px" }}>{item.carType}</td>
                    <td style={{ padding: "12px" }}>
                        {item.confirmed ? <span style={{ color: "green", fontWeight: "bold" }}>Confirmed</span> : <span style={{ color: "orange", fontWeight: "bold" }}>Pending</span>}
                    </td>
                    <td style={{ padding: "12px" }}>
                        {!item.confirmed && (
                            <button onClick={() => handleConfirm(item.id)} className="colored-button" style={{ padding: "6px 12px", borderRadius: "5px", cursor: "pointer", border:"none" }}>Validate</button>
                        )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
      </div>
    </section>
  );
}

export default AdminDashboard;