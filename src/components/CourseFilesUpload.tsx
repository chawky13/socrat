import React from "react";

export default function CourseFilesUpload() {
  return (
    <div className="w-full">
      <label
        htmlFor="courseFiles"
        className="flex flex-col items-center justify-center w-full p-8
                   border-2 border-dashed border-slate-600 rounded-xl
                   bg-slate-900 hover:border-indigo-500 hover:bg-slate-800
                   cursor-pointer transition"
      >
        {/* Icône upload */}
        <svg
          className="w-10 h-10 text-indigo-400 mb-3"
          fill="none"
          stroke="currentColor"
          strokeWidth="1.5"
          viewBox="0 0 24 24"
        >
          <path
            strokeLinecap="round"
            strokeLinejoin="round"
            d="M12 16v-8m0 0l-3 3m3-3l3 3M4 16v1a3 3 0 003 3h10a3 3 0 003-3v-1"
          />
        </svg>

        {/* Texte principal */}
        <p className="text-slate-200 font-medium">
          Dépose tes fichiers de cours
        </p>

        {/* Texte secondaire */}
        <p className="text-slate-400 text-sm mt-1">
          PDF, DOCX ou TXT — option vitrine
        </p>

        {/* Input réel (caché) */}
        <input
          id="courseFiles"
          type="file"
          multiple
          accept=".pdf,.docx,.txt"
          className="hidden"
        />
      </label>
    </div>
  );
}
