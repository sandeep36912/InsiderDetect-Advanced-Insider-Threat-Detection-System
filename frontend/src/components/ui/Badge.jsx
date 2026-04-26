import React from 'react';

const Badge = ({ children, variant = 'default', className = '' }) => {
  const baseStyle = "px-2.5 py-0.5 rounded-full text-xs font-medium border whitespace-nowrap";
  
  const variants = {
    default: "bg-gray-800 text-gray-300 border-gray-700",
    success: "bg-green-500/10 text-green-400 border-green-500/20",
    warning: "bg-yellow-500/10 text-yellow-400 border-yellow-500/20",
    danger: "bg-red-500/10 text-red-400 border-red-500/20",
    primary: "bg-blue-500/10 text-blue-400 border-blue-500/20",
  };

  return (
    <span className={`${baseStyle} ${variants[variant]} ${className}`}>
      {children}
    </span>
  );
};

export default Badge;
