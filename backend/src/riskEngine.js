function computeRuleScore(activity) {
  let score = 0;
  let reasons = [];

  if ((activity.filesCopied || 0) > 10) { score += 20; reasons.push("excessive data downloads"); }
  if ((activity.sensitiveInteractions || 0) > 3) { score += 30; reasons.push("sensitive data usage"); }
  if ((activity.fileAccessCount || 0) > 30) { score += 15; reasons.push("excessive file access"); }
  if ((activity.sessionDuration || 0) > 540) { score += 10; reasons.push("long session duration"); }
  if ((activity.loginHour || 12) < 6 || (activity.loginHour || 12) > 22) { score += 10; reasons.push("unusual login time"); }

  return { score: Math.min(score, 100), reasons };
}

function combineScores(mlScore, ruleResult) {
  const normalizedMl = Math.max(0, Math.min(100, Math.round(mlScore * 100)));
  const finalScore = Math.round(normalizedMl * 0.6 + ruleResult.score * 0.4);

  let level = "Low";
  if (finalScore >= 70) level = "High";
  else if (finalScore >= 40) level = "Medium";

  let reasons = [...ruleResult.reasons];
  if (normalizedMl >= 80) reasons.push("abnormal behaviour pattern detected by AI");

  return { finalScore, level, reasons };
}

function alertForLevel(level) {
  if (level === "High") return "HIGH_RISK_HIGHLIGHT";
  if (level === "Medium") return "NOTIFY_ADMIN";
  return "NONE";
}

module.exports = {
  computeRuleScore,
  combineScores,
  alertForLevel
};
