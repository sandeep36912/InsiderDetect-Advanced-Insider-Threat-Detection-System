import React from 'react';

const Card = ({ children, className = '', title, noPadding = false }) => {
  return (
    <div className={`bg-card rounded-xl border border-gray-800 shadow-md flex flex-col ${className}`}>
      {title && (
        <div className="px-6 py-4 border-b border-gray-800">
          <h3 className="font-semibold text-gray-200">{title}</h3>
        </div>
      )}
      <div className={`${noPadding ? '' : 'p-6'} flex-1`}>
        {children}
      </div>
    </div>
  );
};

export default Card;
