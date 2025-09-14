import pickle
import pandas as pd
from flask import Flask, request, jsonify
from flask_cors import CORS
from urllib.parse import urlparse
import re

# Initialize Flask App and CORS
app = Flask(__name__)
# Allow requests from any origin.
CORS(app)

# Load the trained RandomForest model
try:
    with open("final_rf_model.pkl", "rb") as f:
        model = pickle.load(f)
        # Get the feature names the model was trained on
        model_features = model.feature_names_in_
except FileNotFoundError:
    print("Error: model file 'final_rf_model.pkl' not found.")
    model = None
    model_features = []

# Feature extractor function (from your uploaded app.py)
def extract_features(url):
    features = {}
    try:
        parsed = urlparse(url)
        hostname = parsed.netloc
        path = parsed.path
        query = parsed.query

        # --- Basic counts ---
        features['NumDots'] = url.count('.')
        features['SubdomainLevel'] = hostname.count('.')
        features['PathLevel'] = path.count('/')
        features['UrlLength'] = len(url)
        features['NumDash'] = url.count('-')
        features['NumDashInHostname'] = hostname.count('-')
        features['AtSymbol'] = 1 if '@' in url else 0
        features['TildeSymbol'] = 1 if '~' in url else 0
        features['NumUnderscore'] = url.count('_')
        features['NumPercent'] = url.count('%')
        features['NumQueryComponents'] = query.count('=')
        features['NumAmpersand'] = query.count('&')
        features['NumHash'] = url.count('#')
        features['NumNumericChars'] = sum(c.isdigit() for c in url)
        features['HostnameLength'] = len(hostname)
        features['PathLength'] = len(path)
        features['QueryLength'] = len(query)
        features['DoubleSlashInPath'] = 1 if '//' in path else 0
        features['IpAddress'] = 1 if re.match(r"^\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}$", hostname) else 0

        # Initialize all other expected model features to 0
        for feature in model_features:
            if feature not in features:
                features[feature] = 0

    except Exception as e:
        print(f"Error extracting features for URL {url}: {e}")
        # Return a dictionary of zeros if parsing fails
        return {feature: 0 for feature in model_features}
        
    return features

@app.route("/predict", methods=["POST"])
def predict():
    if not model:
        return jsonify({"error": "Model is not loaded on the server"}), 500

    data = request.get_json()
    url = data.get("url")

    if not url:
        return jsonify({"error": "URL not provided"}), 400

    # 1. Extract features from the URL
    features_dict = extract_features(url)
    
    # 2. Align features with the model's expected input
    df = pd.DataFrame([features_dict])
    df = df[model_features]

    # 3. Make a prediction
    try:
        prediction = model.predict(df)[0]
        prediction_prob = model.predict_proba(df)[0]
    except Exception as e:
        return jsonify({"error": f"Prediction failed: {e}"}), 500
        
    is_phishing = bool(prediction)
    
    # 4. Create the JSON response
    response = {
        "url": url,
        "label": "phishing" if is_phishing else "safe",
        "score": float(prediction_prob[1]) # Probability of being phishing
    }
    
    return jsonify(response)

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True)