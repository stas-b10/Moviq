import { useEffect } from "react";
import { FaCheckCircle } from "react-icons/fa";
import { FaCircleExclamation } from "react-icons/fa6";

interface AlertProps {
  message: string;
  type: "success" | "error";
  onClose: () => void;
}

export default function Alert({
  message,
  type,
  onClose,
}: AlertProps) {
  useEffect(() => {
    if (!message) return;

    const timer = setTimeout(onClose, 3500);
    return () => clearTimeout(timer);
  }, [message, onClose]);

  if (!message) return null;

  const isSuccess = type === "success";

  return (
    <div className="fixed bottom-6 left-1/2 z-[9999] w-[calc(100%-32px)] max-w-sm -translate-x-1/2 animate-[slideUp_0.3s_ease-out]">
      <div
        className={`flex items-center gap-3 rounded-xl border bg-white px-4 py-3 shadow-2xl dark:bg-[#08152D] ${
          isSuccess
            ? "border-green-500/30"
            : "border-red-500/30"
        }`}
      >
        {isSuccess ? (
          <FaCheckCircle className="shrink-0 text-green-500" />
        ) : (
          <FaCircleExclamation className="shrink-0 text-red-500" />
        )}

        <p className="text-sm font-medium text-[#091E51] dark:text-white">
          {message}
        </p>
      </div>
    </div>
  );
}
