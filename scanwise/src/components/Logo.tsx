import React from 'react';

export const Logo = ({ className = "w-8 h-8" }: { className?: string }) => (
  <svg 
    viewBox="0 0 100 100" 
    fill="none" 
    xmlns="http://www.w3.org/2000/svg" 
    className={className}
  >
    <rect width="100" height="100" rx="24" fill="url(#logo-gradient)" />
    <path 
      d="M30 35C30 32.2386 32.2386 30 35 30H65C67.7614 30 70 32.2386 70 35V45M30 65C30 67.7614 32.2386 70 35 70H65C67.7614 70 70 67.7614 70 65V55" 
      stroke="white" 
      strokeWidth="8" 
      strokeLinecap="round" 
    />
    <path 
      d="M25 50H75" 
      stroke="white" 
      strokeWidth="4" 
      strokeDasharray="8 8" 
      strokeLinecap="round"
      opacity="0.6"
    >
      <animate 
        attributeName="stroke-dashoffset" 
        from="0" 
        to="16" 
        dur="1s" 
        repeatCount="indefinite" 
      />
    </path>
    <circle cx="50" cy="50" r="12" fill="white" fillOpacity="0.2" />
    <circle cx="50" cy="50" r="6" fill="white" />
    <defs>
      <linearGradient id="logo-gradient" x1="0" y1="0" x2="100" y2="100" gradientUnits="userSpaceOnUse">
        <stop stopColor="#4F46E5" />
        <stop offset="1" stopColor="#7C3AED" />
      </linearGradient>
    </defs>
  </svg>
);
