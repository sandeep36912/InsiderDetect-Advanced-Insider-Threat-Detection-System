import pandas as pd
from sklearn.ensemble import IsolationForest
from sklearn.preprocessing import StandardScaler
import joblib

# 1. Load the dataset
print("Loading dataset...")
df = pd.read_csv('user_behavior_dataset.csv')

# Drop the label column (Isolation Forest is unsupervised, it finds patterns without labels)
X = df.drop(columns=['label'])

# 2. Scale the features
# This ensures a feature with large numbers (session_duration) doesn't overpower small numbers (login_hour)
print("Scaling features...")
scaler = StandardScaler()
X_scaled = scaler.fit_transform(X)

# 3. Initialize and Train the Isolation Forest
# contamination=0.05 means we expect ~5% of the data to be anomalous (50/1050 is ~4.7%)
print("Training Isolation Forest model...")
model = IsolationForest(n_estimators=100, contamination=0.05, random_state=42)
model.fit(X_scaled)

# 4. Save the Model and the Scaler
# You MUST save the scaler too, because incoming live data must be scaled the exact same way!
joblib.dump(model, 'insider_threat_model.pkl')
joblib.dump(scaler, 'feature_scaler.pkl')

print("Model and Scaler saved successfully! Ready for Node.js API integration.")