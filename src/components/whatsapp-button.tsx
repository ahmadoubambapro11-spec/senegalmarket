const SUPPORT_MESSAGE = "Bonjour, j'ai besoin d'aide sur Senegal Market.";

export function WhatsAppButton() {
  const number = process.env.NEXT_PUBLIC_WHATSAPP_SUPPORT_NUMBER;
  if (!number) return null;

  const href = `https://wa.me/${number}?text=${encodeURIComponent(SUPPORT_MESSAGE)}`;

  return (
    <a
      href={href}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Contacter le service client sur WhatsApp"
      className="fixed right-4 bottom-4 z-50 flex h-14 w-14 items-center justify-center rounded-full bg-[#25D366] text-white shadow-lg transition hover:scale-105 hover:shadow-xl sm:right-6 sm:bottom-6 sm:h-16 sm:w-16"
    >
      <svg viewBox="0 0 32 32" aria-hidden="true" className="h-7 w-7 sm:h-8 sm:w-8" fill="currentColor">
        <path d="M16.001 3C9.373 3 4 8.373 4 15c0 2.386.696 4.605 1.897 6.47L4 29l7.72-1.858A11.94 11.94 0 0 0 16.001 27C22.628 27 28 21.627 28 15S22.628 3 16.001 3Zm6.86 16.845c-.294.828-1.454 1.554-2.397 1.756-.638.136-1.47.244-4.27-.917-3.582-1.482-5.887-5.106-6.067-5.343-.173-.237-1.454-1.937-1.454-3.694 0-1.757.919-2.62 1.246-2.98.294-.324.68-.42.905-.42.226 0 .452.002.65.012.226.011.514-.086.803.612.294.71.997 2.467 1.084 2.647.087.18.146.394.03.63-.116.238-.174.386-.347.594-.174.208-.365.463-.522.622-.174.174-.355.363-.153.712.203.35.902 1.49 1.938 2.412 1.332 1.188 2.454 1.556 2.804 1.732.35.174.554.146.759-.088.203-.235.874-1.02 1.107-1.37.232-.35.465-.293.784-.176.32.117 2.028.957 2.376 1.13.348.174.58.26.666.406.087.146.087.847-.207 1.675Z" />
      </svg>
    </a>
  );
}
