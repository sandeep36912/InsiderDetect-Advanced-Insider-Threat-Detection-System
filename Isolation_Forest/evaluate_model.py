import pandas as pd
import joblib
from sklearn.metrics import classification_report, confusion_matrix
import matplotlib.pyplot as plt
import seaborn as sns

# 1. Load the dataset
print("Loading dataset...")
df = pd.read_csv('user_behavior_dataset.csv')

# Separate features (X) and the true labels (y_true)
X = df.drop(columns=['label'])
y_true = df['label'] # 1 is Normal, -1 is Anomaly

# 2. Load the saved model and scaler
print("Loading model and scaler...")
model = joblib.load('insider_threat_model.pkl')
scaler = joblib.load('feature_scaler.pkl')

# 3. Scale the data and make predictions
# ALWAYS use .transform() during evaluation/production, never .fit_transform()
X_scaled = scaler.transform(X)
y_pred = model.predict(X_scaled)

# 4. Print Evaluation Metrics
print("\n" + "="*40)
print("🎯 MODEL EVALUATION RESULTS")
print("="*40)

print("\n1. Confusion Matrix:")
cm = confusion_matrix(y_true, y_pred, labels=[1, -1])
print(cm)

print("\n2. Classification Report:")
print(classification_report(y_true, y_pred, labels=[1, -1], target_names=["Normal (1)", "Anomaly (-1)"]))

# 5. (Optional) Visualize the Confusion Matrix
plt.figure(figsize=(6,4))
sns.heatmap(cm, annot=True, fmt='d', cmap='Blues', 
            xticklabels=['Predicted Normal', 'Predicted Anomaly'],
            yticklabels=['Actual Normal', 'Actual Anomaly'])
plt.title('Insider Threat Detection - Confusion Matrix')
plt.ylabel('Actual Behavior')
plt.xlabel('Predicted Behavior')
plt.savefig('confusion_matrix.png')
print("\n✅ Confusion matrix visualization saved as 'confusion_matrix.png'")