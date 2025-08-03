import { useState, useEffect } from 'react';
import { ethers } from 'ethers';

const CONTRACT_ADDRESS = "0x5FbDB2315678afecb367f032d93F642f64180aa3";
const EnergyABI = [
  "function sellEnergy(uint256 amount)",
  "function buyEnergy(uint256 amount) payable",
  "function getEnergyTransactions() view returns (tuple(address seller, address buyer, uint256 amount, uint256 timestamp)[])",
  "function energyPricePerUnit() view returns (uint256)",
  "function owner() view returns (address)"
];

export default function EnergyMarket() {
  const [account, setAccount] = useState('');
  const [correctNetwork, setCorrectNetwork] = useState(false);
  const [transactions, setTransactions] = useState([]);
  const [energyPrice, setEnergyPrice] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    const initialize = async () => {
      if (window.ethereum) {
        try {
          const accounts = await window.ethereum.request({ method: 'eth_accounts' });
          if (accounts.length > 0) {
            setAccount(accounts[0]);
            await checkNetwork();
            await loadData();
          }
        } catch (err) {
          setError('Failed to initialize wallet connection');
        }
      }
    };
    initialize();
  }, []);

  const checkNetwork = async () => {
    try {
      const chainId = await window.ethereum.request({ method: 'eth_chainId' });
      setCorrectNetwork(chainId === "0x7a69");
    } catch (err) {
      setError('Network check failed');
    }
  };

  const connectWallet = async () => {
    setError('');
    try {
      setLoading(true);
      const accounts = await window.ethereum.request({ method: 'eth_requestAccounts' });
      setAccount(accounts[0]);
      
      if (window.ethereum.chainId !== "0x7a69") {
        await window.ethereum.request({
          method: 'wallet_addEthereumChain',
          params: [{
            chainId: "0x7a69",
            chainName: "Hardhat Localhost",
            nativeCurrency: { name: "ETH", symbol: "ETH", decimals: 18 },
            rpcUrls: ["http://localhost:8545"]
          }]
        });
      }
      
      await checkNetwork();
      await loadData();
    } catch (err) {
      setError(err.message || 'Wallet connection failed');
    } finally {
      setLoading(false);
    }
  };

  const loadData = async () => {
    if (!account || !correctNetwork) return;
    
    try {
      const provider = new ethers.BrowserProvider(window.ethereum);
      const contract = new ethers.Contract(CONTRACT_ADDRESS, EnergyABI, provider);

      // Load energy price
      const priceWei = await contract.energyPricePerUnit();
      const priceEth = ethers.formatUnits(priceWei, "ether");
      setEnergyPrice(priceEth);

      // Load transactions
      const txData = await contract.getEnergyTransactions();
      setTransactions(txData.map(tx => ({
        seller: tx.seller,
        buyer: tx.buyer,
        amount: ethers.formatUnits(tx.amount, "ether"),
        timestamp: new Date(Number(tx.timestamp) * 1000).toLocaleString()
      })));
      
    } catch (err) {
      setError('Failed to load contract data');
      console.error("Contract error:", err);
    }
  };

  const sellEnergy = async () => {
    try {
      setLoading(true);
      const provider = new ethers.BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();
      const contract = new ethers.Contract(CONTRACT_ADDRESS, EnergyABI, signer);

      const tx = await contract.sellEnergy(ethers.parseUnits("1", "ether"));
      await tx.wait();
      await loadData();
    } catch (err) {
      setError(err.message || 'Sell transaction failed');
    } finally {
      setLoading(false);
    }
  };

  const buyEnergy = async () => {
    try {
      setLoading(true);
      const provider = new ethers.BrowserProvider(window.ethereum);
      const signer = await provider.getSigner();
      const contract = new ethers.Contract(CONTRACT_ADDRESS, EnergyABI, signer);

      const price = await contract.energyPricePerUnit();
      const tx = await contract.buyEnergy(ethers.parseUnits("1", "ether"), {
        value: price
      });
      
      await tx.wait();
      await loadData();
    } catch (err) {
      setError(err.message || 'Buy transaction failed');
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={styles.container}>
      <h1 style={styles.header}>Energy Trading Platform</h1>

      {error && <div style={styles.error}>{error}</div>}

      {!account ? (
        <button 
          style={styles.connectButton}
          onClick={connectWallet}
          disabled={loading}
        >
          {loading ? 'Connecting...' : 'Connect Wallet'}
        </button>
      ) : (
        <div style={styles.walletInfo}>
          <p>Connected: {`${account.slice(0, 6)}...${account.slice(-4)}`}</p>
          {!correctNetwork && (
            <p style={styles.networkWarning}>⚠️ Connect to Hardhat Network</p>
          )}
        </div>
      )}

      <div style={styles.priceCard}>
        <h2>Current Energy Price</h2>
        {energyPrice ? (
          <p style={styles.priceValue}>
            {Number(energyPrice).toFixed(4)} ETH/kWh
          </p>
        ) : (
          <p style={styles.loadingText}>Loading price...</p>
        )}
      </div>

      <div style={styles.actions}>
        <button
          style={styles.actionButton}
          onClick={sellEnergy}
          disabled={!correctNetwork || loading}
        >
          {loading ? 'Processing...' : 'Sell 1 kWh'}
        </button>
        
        <button
          style={styles.actionButton}
          onClick={buyEnergy}
          disabled={!correctNetwork || loading}
        >
          {loading ? 'Processing...' : `Buy 1 kWh (${energyPrice ? Number(energyPrice).toFixed(4) : '...'} ETH)`}
        </button>
      </div>

      <div style={styles.transactions}>
        <h2>Recent Transactions</h2>
        {transactions.length === 0 ? (
          <p style={styles.mutedText}>No transactions yet</p>
        ) : (
          transactions.map((tx, index) => (
            <div key={index} style={styles.txCard}>
              <div style={styles.txHeader}>
                <span>⚡ {tx.amount} kWh</span>
                <span>{tx.timestamp}</span>
              </div>
              <div style={styles.txAddresses}>
                <div>
                  <label>Seller:</label>
                  <span>{`${tx.seller.slice(0, 6)}...${tx.seller.slice(-4)}`}</span>
                </div>
                <div>
                  <label>Buyer:</label>
                  <span>{`${tx.buyer.slice(0, 6)}...${tx.buyer.slice(-4)}`}</span>
                </div>
              </div>
            </div>
          ))
        )}
      </div>
    </div>
  );
}

const styles = {
  container: {
    maxWidth: '800px',
    margin: '2rem auto',
    padding: '2rem',
    fontFamily: 'system-ui, sans-serif',
    backgroundColor: '#f8f9fa',
    borderRadius: '12px',
    boxShadow: '0 2px 8px rgba(0,0,0,0.1)'
  },
  header: {
    color: '#2d3436',
    textAlign: 'center',
    marginBottom: '2rem'
  },
  error: {
    backgroundColor: '#ffe3e3',
    color: '#ff0000',
    padding: '1rem',
    borderRadius: '8px',
    marginBottom: '1rem'
  },
  connectButton: {
    width: '100%',
    padding: '1rem',
    backgroundColor: '#4a90e2',
    color: 'white',
    border: 'none',
    borderRadius: '8px',
    fontSize: '1.1rem',
    cursor: 'pointer',
    marginBottom: '2rem'
  },
  walletInfo: {
    backgroundColor: '#e3f2fd',
    padding: '1rem',
    borderRadius: '8px',
    marginBottom: '2rem',
    textAlign: 'center'
  },
  networkWarning: {
    color: '#e67e22',
    marginTop: '0.5rem'
  },
  priceCard: {
    backgroundColor: 'white',
    padding: '2rem',
    borderRadius: '12px',
    marginBottom: '2rem',
    textAlign: 'center',
    boxShadow: '0 2px 4px rgba(0,0,0,0.05)'
  },
  priceValue: {
    fontSize: '2rem',
    color: '#27ae60',
    margin: '1rem 0',
    fontWeight: 'bold'
  },
  loadingText: {
    color: '#7f8c8d',
    fontStyle: 'italic'
  },
  actions: {
    display: 'grid',
    gap: '1rem',
    gridTemplateColumns: '1fr 1fr',
    marginBottom: '2rem'
  },
  actionButton: {
    padding: '1.2rem',
    backgroundColor: '#2ecc71',
    color: 'white',
    border: 'none',
    borderRadius: '8px',
    fontSize: '1.1rem',
    cursor: 'pointer',
    transition: 'opacity 0.2s',
    ':disabled': {
      opacity: 0.7,
      cursor: 'not-allowed'
    }
  },
  transactions: {
    backgroundColor: 'white',
    padding: '2rem',
    borderRadius: '12px',
    boxShadow: '0 2px 4px rgba(0,0,0,0.05)'
  },
  mutedText: {
    color: '#95a5a6',
    textAlign: 'center'
  },
  txCard: {
    backgroundColor: '#f8f9fa',
    padding: '1.5rem',
    borderRadius: '8px',
    margin: '1rem 0'
  },
  txHeader: {
    display: 'flex',
    justifyContent: 'space-between',
    alignItems: 'center',
    marginBottom: '1rem',
    fontWeight: '500'
  },
  txAddresses: {
    display: 'grid',
    gap: '0.5rem',
    color: '#636e72',
    div: {
      display: 'flex',
      gap: '0.5rem'
    },
    label: {
      fontWeight: '500'
    }
  }
};

