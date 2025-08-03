from web3 import Web3
import matlab.engine
import time

# ✅ Connect to local blockchain (Hardhat)
w3 = Web3(Web3.HTTPProvider("http://127.0.0.1:8545"))
if not w3.is_connected():
    raise Exception("❌ Failed to connect to blockchain")
print("✅ Connected to blockchain")

# ✅ Smart contract address and ABI
contract_address = "0x5FbDB2315678afecb367f032d93F642f64180aa3"
abi = [
    {
        "anonymous": False,
        "inputs": [
            {"indexed": False, "internalType": "address", "name": "seller", "type": "address"},
            {"indexed": False, "internalType": "address", "name": "buyer", "type": "address"},
            {"indexed": False, "internalType": "uint256", "name": "energyAmount", "type": "uint256"}
        ],
        "name": "TradeExecuted",
        "type": "event"
    }
]

# ✅ Create contract instance
contract = w3.eth.contract(address=contract_address, abi=abi)

# ✅ Start MATLAB Engine
print("🚀 Starting MATLAB engine...")
eng = matlab.engine.start_matlab()
print("✅ MATLAB engine started.")

# ✅ Create filter for TradeExecuted event (Web3.py v6+)
event_signature_hash = w3.keccak(text="TradeExecuted(address,address,uint256)").hex()
event_filter = w3.eth.filter({
    "address": contract_address,
    "topics": [event_signature_hash]
})

print("🔁 Listening for TradeExecuted events...")

# ✅ Function to handle new events
def handle_event(event):
    decoded_event = contract.events.TradeExecuted().process_log(event)
    seller = decoded_event['args']['seller']
    buyer = decoded_event['args']['buyer']
    energy_kWh = decoded_event['args']['energyAmount']
    print(f"\n🔔 New Trade Executed!")
    print(f"   Seller: {seller}")
    print(f"   Buyer : {buyer}")
    print(f"   Energy: {energy_kWh} kWh")

    # ✅ Call MATLAB STATCOM logic
    eng.microgrid_statcom_voltage_control(float(energy_kWh), nargout=0)

# ✅ Infinite loop to poll for events
while True:
    for event in event_filter.get_new_entries():
        handle_event(event)
    time.sleep(2)

