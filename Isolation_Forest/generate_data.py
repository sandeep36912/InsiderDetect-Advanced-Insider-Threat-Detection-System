import pandas as pd
import numpy as np
import random

# Set random seed for reproducibility
np.random.seed(42)

# Parameters
num_normal_users = 1000
num_anomalies = 50

data = []

# 1. Generate Normal Behavior
for _ in range(num_normal_users):
    # Normal login hours: Usually between 8 AM (8.0) and 10 AM (10.0)
    login_hour = round(np.random.normal(9.0, 1.0), 1)
    
    # Normal session duration: 2 to 8 hours (120 - 480 mins)
    session_duration = int(np.random.normal(300, 60))
    
    # Normal file access: 5 to 30 files
    files_accessed = int(np.random.normal(15, 5))
    
    # Normal files copied: 0 to 5 files
    files_copied = max(0, int(np.random.normal(2, 2)))
    
    # Sensitive access: Rare for normal users unless specifically authorized
    sensitive_access = np.random.choice([0, 1], p=[0.9, 0.1])
    
    data.append([login_hour, session_duration, max(1, files_accessed), files_copied, sensitive_access, 1])

# 2. Generate Anomalous Behavior (The "Threats")
for _ in range(num_anomalies):
    # Anomaly 1: Odd hours (e.g., 2 AM)
    login_hour = random.choice([2.0, 3.0, 4.0, 23.0])
    
    # Anomaly 2: Very short or very long sessions
    session_duration = random.choice([15, 900])
    
    # Anomaly 3: Mass file hoarding
    files_accessed = random.randint(100, 500)
    files_copied = random.randint(50, 200)
    
    # Anomaly 4: Hitting sensitive files hard
    sensitive_access = random.randint(5, 20)
    
    # We append -1 as the label (just for our reference, Isolation Forest won't see this during training)
    data.append([login_hour, session_duration, files_accessed, files_copied, sensitive_access, -1])

# 3. Save to CSV
columns = ['login_hour', 'session_duration', 'files_accessed', 'files_copied', 'sensitive_access', 'label']
df = pd.DataFrame(data, columns=columns)

# Shuffle the dataset
df = df.sample(frac=1).reset_index(drop=True)
df.to_csv('user_behavior_dataset.csv', index=False)

print(f"Dataset generated with {len(df)} records. Saved as 'user_behavior_dataset.csv'")