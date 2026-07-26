# Severity weight configuration
SEVERITY_WEIGHTS = {
    "info": 10.0,
    "warning": 30.0,
    "error": 60.0,
    "critical": 90.0
}

# Asset criticality multiplier configuration
CRITICALITY_MULTIPLIERS = {
    "low": 0.8,
    "medium": 1.0,
    "high": 1.3,
    "critical": 1.7
}


def calculate_risk(
    severity: str,
    confidence: float,
    asset_criticality: str = "medium",
    has_recent_incidents: bool = False
) -> float:
    """
    Calculate dynamic risk score (0 to 100).
    Formula: (Severity Weight * Confidence) * Asset Criticality * History Multiplier
    """
    # 1. Base Severity Weight
    base_weight = SEVERITY_WEIGHTS.get(severity.lower(), 20.0)

    # 2. Apply Confidence
    adjusted_score = base_weight * confidence

    # 3. Apply Asset Criticality
    criticality_mult = CRITICALITY_MULTIPLIERS.get(asset_criticality.lower(), 1.0)
    adjusted_score *= criticality_mult

    # 4. Apply Historical Context (Repeated attacks on asset increases risk)
    if has_recent_incidents:
        adjusted_score *= 1.35

    # Cap score between 0 and 100
    return min(100.0, max(0.0, round(adjusted_score, 2)))


def determine_response(threat_category: str, risk_score: float) -> str:
    """
    Determine the most appropriate mitigation action.
    Returns: block_ip, isolate_host, terminate_session, alert_only, none
    """
    if threat_category == "normal" or risk_score < 25.0:
        return "none"
        
    if risk_score >= 75.0:
        # High Risk
        if threat_category in ["data_exfiltration", "malicious_process"]:
            return "isolate_host"
        elif threat_category in ["brute_force", "unauthorized_access"]:
            return "block_ip"
        return "isolate_host"
        
    if risk_score >= 40.0:
        # Medium Risk
        if threat_category in ["brute_force", "unauthorized_access"]:
            return "block_ip"
        elif threat_category == "malicious_process":
            return "terminate_session"
        return "alert_only"

    # Low Risk
    return "alert_only"


def get_default_mitigation(threat_category: str, response_action: str) -> str:
    """
    Returns standard mitigation instructions before applying LLM analysis.
    """
    mitigations = {
        "brute_force": "Block source IP address on network gateways. Enforce rate limiting. Reset user passwords and enable Multi-Factor Authentication.",
        "unauthorized_access": "Revoke active login tokens/credentials for target user. Audit IAM policies. Lock target service account.",
        "data_exfiltration": "Isolate host immediately. Block outbound destination IP. Inspect firewall configs and active data transfers.",
        "malicious_process": "Terminate suspicious process ID. Quarantine system for forensics. Perform malware scan.",
        "reconnaissance": "Block scanner IP address. Configure firewall port blocking policies. Disable unnecessary exposed ports."
    }
    
    base_mitigation = mitigations.get(threat_category, "Alert security analysts for incident review.")
    
    if response_action != "none":
        return f"{base_mitigation} Automated Response Triggered: {response_action.upper()} completed."
    return base_mitigation
