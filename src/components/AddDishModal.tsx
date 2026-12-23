"use client";

import React, { useEffect, useState } from "react";
import { Camera, X } from "lucide-react";
import { CourseType, Recipe } from "@/lib/types";
import { COURSE_LABELS } from "@/data/recipes";
import { compressRecipePhoto } from "@/lib/image-upload";
import { useBodyScrollLock } from "@/lib/use-scroll-lock";

const ALL_COURSE_OPTIONS: CourseType[] = [
  "hapje",
  "amuse",
  "voor",
  "soep",
  "tussen",
  "spoom",
  "hoofd",
  "bij",
  "ontbijt",
  "na",
];

interface AddDishModalProps {
  open: boolean;
  onClose: () => void;
  currentUser: string;
  defaultCourses?: CourseType[];
  defaultName?: string;
  title?: string;
  submitLabel?: string;
  onCreateRecipe: (recipe: Recipe) => void;
}

export function AddDishModal({
  open,
  onClose,
  currentUser,
  defaultCourses,
  defaultName,
  title = "Nieuw gerecht toevoegen",
  submitLabel = "Toevoegen",
  onCreateRecipe,
}: AddDishModalProps) {
  const [newName, setNewName] = useState("");
  const [newUrl, setNewUrl] = useState("");
  const [newNote, setNewNote] = useState("");
  const [newCourses, setNewCourses] = useState<CourseType[]>(["hoofd"]);
  const [newIsVeg, setNewIsVeg] = useState(false);
  const [newPhotos, setNewPhotos] = useState<string[]>([]);
  const [uploadingPhoto, setUploadingPhoto] = useState(false);

  useBodyScrollLock(open);

  useEffect(() => {
    if (open) {
      setNewName(defaultName?.trim() || "");
      setNewCourses(
        defaultCourses && defaultCourses.length > 0 ? defaultCourses : ["voor"]
      );
      setNewUrl("");
      setNewNote("");
      setNewIsVeg(false);
      setNewPhotos([]);
    }
  }, [open, defaultName, defaultCourses]);

  if (!open) return null;

  function toggleCourse(c: CourseType) {
    setNewCourses((prev) =>
      prev.includes(c)
        ? prev.length > 1
          ? prev.filter((x) => x !== c)
          : prev
        : [...prev, c]
    );
  }

  async function handlePhotoFiles(e: React.ChangeEvent<HTMLInputElement>) {
    const files = Array.from(e.target.files || []);
    if (files.length === 0) return;
    setUploadingPhoto(true);
    try {
      const compressed = await Promise.all(
        files.slice(0, 4).map((f) => compressRecipePhoto(f))
      );
      setNewPhotos((prev) => [...prev, ...compressed].slice(0, 4));
    } catch (err) {
      console.error(err);
    } finally {
      setUploadingPhoto(false);
      e.target.value = "";
    }
  }

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    const trimmed = newName.trim();
    if (!trimmed) return;
    const recipe: Recipe = {
      id: `idea-${Date.now()}`,
      name: trimmed,
      courses: newCourses,
      yearsUsed: [2026],
      isNew2026: true,
      isUserSuggestion: true,
      suggestedBy: currentUser,
      chefSource: `Voorstel van ${currentUser}`,
      sourceUrl: newUrl.trim() || undefined,
      imageUrl: newPhotos[0] || undefined,
      bookPhotos: newPhotos.length > 0 ? newPhotos : undefined,
      verifiedStatus: "estimated",
      styleTags: ["Eigen idee", "2026"],
      servings: 6,
      chefTip:
        newNote.trim() ||
        `Toegevoegd door ${currentUser} — ingrediënten nog aan te vullen.`,
      containsFishSeafood: false,
      containsOrganMeat: false,
      isVegetarian: newIsVeg,
      ingredients: [],
      steps: newNote.trim() ? [newNote.trim()] : ["Zie boekfoto of bronlink."],
      winePairing: {
        primary: "Nog te bepalen",
        alternatives: [],
        notes: "Vraag de Chef AI voor een passend wijnadvies.",
      },
    };
    onCreateRecipe(recipe);
    onClose();
  }

  return (
    <div
      className="fixed inset-0 z-[60] flex items-stretch sm:items-center justify-center bg-[#FAF7F2] sm:bg-black/45 sm:p-4 sm:backdrop-blur-[2px]"
      onClick={onClose}
    >
      <form
        onSubmit={handleSubmit}
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-md sm:rounded-2xl sm:border sm:border-[#E5DBC9] bg-[#FAF7F2] p-5 pb-[calc(1.25rem+env(safe-area-inset-bottom))] shadow-2xl space-y-4 h-[100dvh] sm:h-auto sm:max-h-[90dvh] overflow-y-auto overscroll-contain"
      >
        <div className="flex items-center justify-between">
          <h3 className="font-serif text-xl font-semibold text-[#1E1C1A]">
            {title}
          </h3>
          <button
            type="button"
            onClick={onClose}
            className="rounded-full p-1 text-[#7A6F63] hover:bg-[#EAE1D2]"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#5A5147] mb-1">
            Naam van het gerecht *
          </label>
          <input
            type="text"
            required
            autoFocus
            value={newName}
            onChange={(e) => setNewName(e.target.value)}
            placeholder="Bijv. Gordon Ramsay's Beef Wellington of Gepofte prei"
            className="w-full rounded-xl border border-[#DED4C4] bg-white px-3 py-2 text-sm focus:border-[#1B3A2D] focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#5A5147] mb-1.5">
            Voor welke gang(en) is dit mogelijk?
          </label>
          <div className="flex flex-wrap gap-1.5">
            {ALL_COURSE_OPTIONS.map((c) => {
              const active = newCourses.includes(c);
              return (
                <button
                  key={c}
                  type="button"
                  onClick={() => toggleCourse(c)}
                  className={`rounded-full px-2.5 py-1 text-xs font-medium transition-colors ${
                    active
                      ? "bg-[#1B3A2D] text-white"
                      : "bg-white border border-[#DED4C4] text-[#5A5147]"
                  }`}
                >
                  {COURSE_LABELS[c]}
                </button>
              );
            })}
          </div>
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#5A5147] mb-1">
            Bronlink / YouTube / Instagram (optioneel)
          </label>
          <input
            type="url"
            value={newUrl}
            onChange={(e) => setNewUrl(e.target.value)}
            placeholder="https://youtube.com/watch?v=..."
            className="w-full rounded-xl border border-[#DED4C4] bg-white px-3 py-2 text-sm focus:border-[#1B3A2D] focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#5A5147] mb-1">
            Korte toelichting (optioneel)
          </label>
          <textarea
            rows={2}
            value={newNote}
            onChange={(e) => setNewNote(e.target.value)}
            placeholder="Waarom lekker / met welke saus, wijn of bijgerecht..."
            className="w-full rounded-xl border border-[#DED4C4] bg-white px-3 py-2 text-sm focus:border-[#1B3A2D] focus:outline-none"
          />
        </div>

        <div>
          <label className="block text-xs font-semibold text-[#5A5147] mb-1">
            Foto(&rsquo;s) van kookboekpagina of gerecht (optioneel, max 4)
          </label>
          <label className="flex cursor-pointer items-center justify-center gap-2 rounded-xl border border-dashed border-[#C7B9A4] bg-white px-3 py-2.5 text-xs font-medium text-[#5A5147] hover:border-[#1B3A2D] hover:text-[#1B3A2D]">
            <Camera className="h-4 w-4" />
            <span>
              {uploadingPhoto
                ? "Foto verwerken..."
                : "Kies of maak foto uit kookboek"}
            </span>
            <input
              type="file"
              accept="image/*"
              multiple
              onChange={handlePhotoFiles}
              className="hidden"
            />
          </label>
          {newPhotos.length > 0 && (
            <div className="mt-2 flex flex-wrap gap-2">
              {newPhotos.map((src, idx) => (
                <div
                  key={idx}
                  className="relative h-16 w-16 overflow-hidden rounded-lg border border-[#DED4C4]"
                >
                  {/* eslint-disable-next-line @next/next/no-img-element */}
                  <img
                    src={src}
                    alt={`Foto ${idx + 1}`}
                    className="h-full w-full object-cover"
                  />
                  <button
                    type="button"
                    onClick={() =>
                      setNewPhotos((prev) => prev.filter((_, i) => i !== idx))
                    }
                    className="absolute right-0.5 top-0.5 rounded-full bg-black/65 p-0.5 text-white"
                  >
                    <X className="h-3 w-3" />
                  </button>
                </div>
              ))}
            </div>
          )}
        </div>

        <label className="inline-flex items-center gap-2 text-xs text-[#4A423A] cursor-pointer">
          <input
            type="checkbox"
            checked={newIsVeg}
            onChange={(e) => setNewIsVeg(e.target.checked)}
            className="accent-[#1B3A2D]"
          />
          Vegetarisch gerecht
        </label>

        <div className="flex justify-end gap-2 pt-2">
          <button
            type="button"
            onClick={onClose}
            className="rounded-xl px-4 py-2 text-xs font-medium text-[#6B6156] hover:bg-[#EFE8DC]"
          >
            Annuleren
          </button>
          <button
            type="submit"
            className="rounded-xl bg-[#1B3A2D] px-4 py-2 text-xs font-semibold text-white hover:bg-[#142D22]"
          >
            {submitLabel}
          </button>
        </div>
      </form>
    </div>
  );
}
