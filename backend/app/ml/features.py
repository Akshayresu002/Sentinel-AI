import re
from typing import Dict, Any, List

# Log Type mapping
LOG_TYPE_MAP = {
    "auth": 1.0,
    "linux": 2.0,
    "windows": 3.0,
    "network": 4.0,
    "firewall": 5.0,
    "process": 6.0
}

# Severity mapping
SEVERITY_MAP = {
    "info": 1.0,
    "warning": 2.0,
    "error": 3.0,
    "critical": 4.0
}

# Criticality mapping
CRITICALITY_MAP = {
    "low": 1.0,
    "medium": 2.0,
    "high": 3.0,
    "critical": 4.0
}

# Suspicious keywords in process names / logs
SUSPICIOUS_KEYWORDS = [
    "mimikatz", "nc", "netcat", "nmap", "whoami", "chmod", "sudo", 
    "wget", "curl", "cmd.exe", "powershell", "ncat", "hydra", "metasploit"
]


def extract_features(log_data: Dict[str, Any], asset_criticality: str = "medium") -> List[float]:
    """
    Extract a fixed-length numerical feature vector from a log event.
    Vector format (8 features):
    [log_type_enc, severity_enc, is_admin_or_root, is_failed, bytes_transferred, port_dest, is_suspicious_cmd, asset_criticality_enc]
    """
    # 1. Log Type encoding
    log_type = str(log_data.get("log_type", "")).lower()
    log_type_enc = LOG_TYPE_MAP.get(log_type, 0.0)

    # 2. Severity encoding
    severity = str(log_data.get("severity", "")).lower()
    severity_enc = SEVERITY_MAP.get(severity, 1.0)

    # Convert payload keys and values to string for scanning
    payload = log_data.get("raw_payload", {})
    payload_str = str(payload).lower()

    # 3. Admin / Root attempt indicator
    is_admin_or_root = 0.0
    if any(keyword in payload_str for keyword in ["root", "admin", "administrator", "system"]):
        is_admin_or_root = 1.0

    # 4. Failed / Login failure indicator
    is_failed = 0.0
    if any(keyword in payload_str for keyword in ["fail", "error", "invalid", "reject", "deny"]):
        is_failed = 1.0

    # 5. Bytes transferred
    bytes_transferred = 0.0
    # Search for numeric bytes/size/length in payload
    for key in ["bytes", "size", "length", "sent", "received"]:
        if key in payload:
            try:
                bytes_transferred = float(payload[key])
                break
            except (ValueError, TypeError):
                pass

    # 6. Destination Port
    port_dest = 0.0
    for key in ["port", "dest_port", "dst_port", "dport"]:
        if key in payload:
            try:
                port_dest = float(payload[key])
                break
            except (ValueError, TypeError):
                pass

    # 7. Suspicious commands/processes detection
    is_suspicious_cmd = 0.0
    if any(keyword in payload_str for keyword in SUSPICIOUS_KEYWORDS):
        is_suspicious_cmd = 1.0

    # 8. Asset criticality encoding
    asset_crit_enc = CRITICALITY_MAP.get(asset_criticality.lower(), 2.0)

    return [
        log_type_enc,
        severity_enc,
        is_admin_or_root,
        is_failed,
        bytes_transferred,
        port_dest,
        is_suspicious_cmd,
        asset_crit_enc
    ]
