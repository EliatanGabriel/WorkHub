import { cn } from "@/lib/utils";

export function WorkHubMark({ className }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 512 512"
      role="img"
      aria-label="WorkHub"
      className={cn("shrink-0", className)}
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
    >
      <defs>
        <linearGradient id="workhub-bg" x1="72" y1="40" x2="440" y2="472" gradientUnits="userSpaceOnUse">
          <stop stopColor="#4F46E5" />
          <stop offset="0.55" stopColor="#6366F1" />
          <stop offset="1" stopColor="#8B5CF6" />
        </linearGradient>
        <radialGradient id="workhub-glow" cx="140" cy="96" r="420" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFFFFF" stopOpacity="0.3" />
          <stop offset="0.6" stopColor="#FFFFFF" stopOpacity="0" />
        </radialGradient>
        <linearGradient id="workhub-mark" x1="256" y1="160" x2="256" y2="352" gradientUnits="userSpaceOnUse">
          <stop stopColor="#FFFFFF" />
          <stop offset="1" stopColor="#E9E7FF" />
        </linearGradient>
      </defs>
      <rect width="512" height="512" rx="116" fill="url(#workhub-bg)" />
      <rect width="512" height="512" rx="116" fill="url(#workhub-glow)" />
      <path
        d="M112 160 L184 352 L256 208 L328 352 L400 160"
        stroke="url(#workhub-mark)"
        strokeWidth="58"
        strokeLinecap="round"
        strokeLinejoin="round"
      />
      <rect
        x="1"
        y="1"
        width="510"
        height="510"
        rx="115"
        stroke="#FFFFFF"
        strokeOpacity="0.18"
        strokeWidth="2"
      />
    </svg>
  );
}
