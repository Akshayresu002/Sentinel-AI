import os
import joblib
import numpy as np
import logging
from sklearn.ensemble import RandomForestClassifier, IsolationForest

logger = logging.getLogger("sentinel_ai")

# Directory of this script
ML_DIR = os.path.dirname(os.path.abspath(__file__))
RF_MODEL_PATH = os.path.join(ML_DIR, "threat_rf.joblib")
IF_MODEL_PATH = os.path.join(ML_DIR, "anomaly_if.joblib")

# Threat Categories mapping
THREAT_CATEGORIES = {
    0: "normal",
    1: "brute_force",
    2: "unauthorized_access",
    3: "data_exfiltration",
    4: "malicious_process",
    5: "reconnaissance"
}


def generate_synthetic_data():
    """
    Generate synthetic dataset for initial model training.
    Features vector:
    [log_type_enc, severity_enc, is_admin_or_root, is_failed, bytes_transferred, port_dest, is_suspicious_cmd, asset_criticality_enc]
    """
    logger.info("Generating synthetic cybersecurity training dataset...")
    X = []
    y = []

    # Category 0: Normal log entries (lots of them)
    for _ in range(200):
        # Normal auth, info severity, no admin attempt, no failed, small bytes, common ports (80/443), no suspicious cmd, medium criticality
        X.append([1.0, 1.0, 0.0, 0.0, float(np.random.randint(100, 2000)), 443.0, 0.0, 2.0])
        y.append(0)
        # Normal network
        X.append([4.0, 1.0, 0.0, 0.0, float(np.random.randint(500, 10000)), 80.0, 0.0, 2.0])
        y.append(0)

    # Category 1: Brute Force
    for _ in range(50):
        # Auth log, warning/error, admin attempt, failed, small/no bytes, ssh port (22) or rdp (3389)
        X.append([1.0, 3.0, 1.0, 1.0, 0.0, 22.0, 0.0, 3.0])
        y.append(1)

    # Category 2: Unauthorized Access
    for _ in range(50):
        # Auth log, critical severity, admin attempt, success (failed=0), no bytes, ssh port (22)
        X.append([1.0, 4.0, 1.0, 0.0, 0.0, 22.0, 0.0, 4.0])
        y.append(2)

    # Category 3: Data Exfiltration
    for _ in range(50):
        # Network or firewall, error severity, no admin, no failed, HUGE bytes, random high port
        X.append([4.0, 3.0, 0.0, 0.0, float(np.random.randint(10**7, 10**8)), 49152.0, 0.0, 3.0])
        y.append(3)

    # Category 4: Malicious Process
    for _ in range(50):
        # Process log, critical, admin attempt, no failed, small bytes, no port, suspicious cmd
        X.append([6.0, 4.0, 1.0, 0.0, 100.0, 0.0, 1.0, 3.0])
        y.append(4)

    # Category 5: Reconnaissance (Port scan)
    for _ in range(50):
        # Firewall or network, warning, no admin, failed/rejected, small bytes, target random ports
        X.append([5.0, 2.0, 0.0, 1.0, 64.0, float(np.random.randint(1, 65535)), 0.0, 2.0])
        y.append(5)

    return np.array(X), np.array(y)


def train_models():
    """
    Train and save the Random Forest and Isolation Forest models.
    """
    X, y = generate_synthetic_data()

    logger.info("Training Random Forest Classifier (Threat Classification)...")
    rf_model = RandomForestClassifier(n_estimators=100, random_state=42)
    rf_model.fit(X, y)
    joblib.dump(rf_model, RF_MODEL_PATH)
    logger.info(f"Random Forest model saved successfully to: {RF_MODEL_PATH}")

    logger.info("Training Isolation Forest (Anomaly Detection)...")
    # Isolation Forest is unsupervised, we fit on normal-dominated data (X)
    if_model = IsolationForest(n_estimators=100, contamination=0.1, random_state=42)
    if_model.fit(X)
    joblib.dump(if_model, IF_MODEL_PATH)
    logger.info(f"Isolation Forest model saved successfully to: {IF_MODEL_PATH}")


def load_models():
    """
    Loads models from disk. Trains them first if they do not exist.
    """
    if not os.path.exists(RF_MODEL_PATH) or not os.path.exists(IF_MODEL_PATH):
        logger.warning("ML models not found. Triggering training pipeline...")
        train_models()

    try:
        rf_model = joblib.load(RF_MODEL_PATH)
        if_model = joblib.load(IF_MODEL_PATH)
        return rf_model, if_model
    except Exception as e:
        logger.error(f"Error loading ML models: {e}")
        # Train again in case of corruption
        train_models()
        return joblib.load(RF_MODEL_PATH), joblib.load(IF_MODEL_PATH)


# Global model references
_rf_model = None
_if_model = None


def get_models():
    """
    Singleton pattern to get loaded models.
    """
    global _rf_model, _if_model
    if _rf_model is None or _if_model is None:
        _rf_model, _if_model = load_models()
    return _rf_model, _if_model


def classify_threat(features: list) -> tuple:
    """
    Classify a log feature vector.
    Returns: (threat_category_name: str, confidence: float)
    """
    rf, _ = get_models()
    features_arr = np.array([features])
    prediction = rf.predict(features_arr)[0]
    probabilities = rf.predict_proba(features_arr)[0]
    confidence = float(probabilities[prediction])
    return THREAT_CATEGORIES.get(prediction, "unknown"), confidence


def detect_anomaly(features: list) -> bool:
    """
    Detect anomalies in log feature vector.
    Returns: is_anomaly: bool
    """
    _, iff = get_models()
    features_arr = np.array([features])
    prediction = iff.predict(features_arr)[0]
    # Isolation Forest returns -1 for anomalies, 1 for normal
    return bool(prediction == -1)
