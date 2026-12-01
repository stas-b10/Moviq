
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FaArrowLeft, FaCamera, FaCheck, FaPen, FaXmark } from "react-icons/fa6";
import { supabase } from "../utils/supabase";
import type { Avatar, ProfileForm } from "../utils/types/profile_edit";
import Footer from "../components/Footer";
import Alert from "../components/Alert";

export default function EditProfile() {
  const navigate = useNavigate();
  const fileInputRef = useRef<HTMLInputElement>(null);

  const [form, setForm] = useState<ProfileForm>({
    username: "",
    full_name: "",
    avatar_url: "",
  });

  const [avatars, setAvatars] = useState<Avatar[]>([]);
  const [selectedFile, setSelectedFile] = useState<File | null>(null);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");
  const [editingField, setEditingField] = useState<"username" | "full_name" | null>(null);
  const [previewUrl, setPreviewUrl] = useState("");
  const [draftValue, setDraftValue] = useState("");

  useEffect(() => {
  return () => {
    if (previewUrl) {
      URL.revokeObjectURL(previewUrl);
    }
  };
}, [previewUrl]);

  useEffect(() => {
    const loadProfile = async () => {
      setLoading(true);
      setError("");

      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        setError("You must be logged in to edit your profile.");
        setLoading(false);
        return;
      }

      const [profileResult, avatarsResult] = await Promise.all([
        supabase
          .from("profiles")
          .select("username, full_name, avatar_url")
          .eq("id", user.id)
          .single(),

        supabase
          .from("avatars")
          .select("id, name, image_url")
          .eq("is_default", true)
          .order("created_at", { ascending: true }),
      ]);

      if (profileResult.error) {
        setError(profileResult.error.message);
        setLoading(false);
        return;
      }

      setForm({
        username: profileResult.data.username ?? "",
        full_name: profileResult.data.full_name ?? "",
        avatar_url: profileResult.data.avatar_url ?? "",
      });

      if (avatarsResult.error) {
        console.error("Could not load default avatars:", avatarsResult.error);
      } else {
        setAvatars(avatarsResult.data ?? []);
      }

      setLoading(false);
    };

    loadProfile();
  }, []);

  const validateUsername = (username: string) => {
  if (username.length < 2 || username.length > 32) {
    return "Username must be between 2 and 32 characters.";
  }

  if (!/^[a-zA-Z0-9_-]+$/.test(username)) {
    return "Only letters, numbers, dashes, and underscores are allowed.";
  }

  if (!/[a-zA-Z]/.test(username)) {
    return "Username must contain at least one letter.";
  }

  if (/^[-_]/.test(username)) {
    return "Username cannot start with a dash or underscore.";
  }

  if (/--|__/.test(username)) {
    return "Username cannot contain repeated dashes or underscores.";
  }

  return "";
};

const usernameChecks = [
  {
    label: "2–32 characters",
    valid: draftValue.length >= 2 && draftValue.length <= 32,
  },
  {
    label: "Letters, numbers, dashes, and underscores only",
    valid: /^[a-zA-Z0-9_-]+$/.test(draftValue),
  },
  {
    label: "At least one letter",
    valid: /[a-zA-Z]/.test(draftValue),
  },
  {
    label: "No spaces",
    valid: !/\s/.test(draftValue),
  },
  {
    label: "No repeated dashes or underscores",
    valid: !/--|__/.test(draftValue),
  },
  {
    label: "Cannot start with a dash or underscore",
    valid: !/^[-_]/.test(draftValue),
  },
];

const isUsernameValid = usernameChecks.every((check) => check.valid);
const isFullNameValid = draftValue.trim().length >= 2 && draftValue.trim().length <= 20;

  const handleFileChange = (
    event: React.ChangeEvent<HTMLInputElement>
  ) => {
    const file = event.target.files?.[0];

    if (!file) return;

    setError("");
    setSuccess("");

    if (!file.type.startsWith("image/")) {
      setError("Please select an image file.");
      event.target.value = "";
      return;
    }

    if (file.size > 5 * 1024 * 1024) {
      setError("The image must be smaller than 5 MB.");
      event.target.value = "";
      return;
    }

    setPreviewUrl(URL.createObjectURL(file));
    setSelectedFile(file);
  };

  

  const handleDefaultAvatar = (avatar: Avatar) => {
  setPreviewUrl("");
  setSelectedFile(null);
  

  setForm((previous) => ({
    ...previous,
    avatar_url: avatar.image_url,
  }));

  setError("");
  setSuccess("");
};

  const handleSave = async (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();

    setError("");
    setSuccess("");

    const username = form.username.trim();
    const fullName = form.full_name.trim();

    const usernameError = validateUsername(username);

    if (usernameError) {
      setError(usernameError);
      return;
    }

    if (fullName.length < 2 || fullName.length > 20) {
      setError("Full name must be between 2 and 20 characters.");
      return;
    }

    setSaving(true);

    try {
      const {
        data: { user },
        error: authError,
      } = await supabase.auth.getUser();

      if (authError || !user) {
        throw new Error("Your session has expired. Please log in again.");
      }

      let avatarUrl = form.avatar_url;

      if (selectedFile) {
        const fileExtension =
          selectedFile.name.split(".").pop()?.toLowerCase() || "jpg";

        const filePath = `${user.id}/avatar-${Date.now()}.${fileExtension}`;

        const { error: uploadError } = await supabase.storage
          .from("avatars")
          .upload(filePath, selectedFile, {
            upsert: true,
            contentType: selectedFile.type,
          });

        if (uploadError) {
          throw uploadError;
        }

        const { data: publicUrlData } = supabase.storage
          .from("avatars")
          .getPublicUrl(filePath);

        avatarUrl = publicUrlData.publicUrl;
      }

      const { error: updateError } = await supabase
        .from("profiles")
        .update({
          username,
          full_name: fullName || null,
          avatar_url: avatarUrl || null,
          updated_at: new Date().toISOString(),
        })
        .eq("id", user.id);

      if (updateError) {
        throw updateError;
      }

      setForm({
        username,
        full_name: fullName,
        avatar_url: avatarUrl,
      });

      setSelectedFile(null);
      setPreviewUrl("");
      setSuccess("Your profile has been updated successfully.");

      setTimeout(() => {
        navigate("/profile");
      }, 900);
    } catch (err) {
      console.error("Profile update error:", err);

      setError(
        err instanceof Error
          ? err.message
          : "Something went wrong while updating your profile."
      );
    } finally {
      setSaving(false);
    }
  };

  const displayedAvatar = previewUrl || form.avatar_url;

  if (loading) {
    return (
      <div className="flex min-h-screen items-center justify-center bg-[#EBFAFF] dark:bg-[#030A1B]">
        <div className="h-10 w-10 animate-spin rounded-full border-4 border-[#228EE5]/20 border-t-[#228EE5]" />
      </div>
    );
  }

  return (
    <main className="min-h-screen bg-[#EBFAFF] px-4 pb-0 pt-32 text-[#091E51] dark:bg-[#030A1B] dark:text-white">
      <div className="mx-auto max-w-[1500px]">
        <button type="button" onClick={() => navigate("/profile")} className="mb-4 flex cursor-pointer items-center gap-2 rounded-xl px-3 py-3 text-sm font-semibold text-[#091E51] transition-colors hover:bg-black/5 dark:text-white dark:hover:bg-white/10">
          <FaArrowLeft />
          Back to profile
        </button>
        <div className="mb-9 px-3">
          <h1 className="text-3xl font-bold space-grotesk-bold sm:text-4xl">
            Edit profile
          </h1>
          <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
            Update your personal information and profile picture.
          </p>
        </div>
        <div className="rounded-3xl border border-[#091E51]/10 bg-white p-6 shadow-xl shadow-[#091E51]/5 dark:border-white/10 dark:bg-[#08152D] sm:p-10">
          <form onSubmit={handleSave} className="space-y-9">
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-[1fr_auto_1fr] lg:gap-10">
              <section>
                <h2 className="mb-6 text-lg font-bold">
                  Profile picture
                </h2>
                <div className="flex flex-col items-center gap-5 sm:flex-row">
                  <div className="relative h-36 w-36 shrink-0">
                    <div className="h-full w-full overflow-hidden rounded-full border-4 border-[#228EE5]/30 bg-[#EBFAFF] dark:bg-[#030A1B]">
                      {displayedAvatar ? (
                        <img src={displayedAvatar} alt="Profile" className="h-full w-full object-cover" />
                      ) : (
                         <div className="flex h-full w-full items-center justify-center text-4xl font-bold text-[#228EE5]">
                          {form.username.charAt(0).toUpperCase() || "U"}
                        </div>
                      )}
                    </div>
                    <button type="button" onClick={() => fileInputRef.current?.click()} aria-label="Upload new profile picture" className="absolute bottom-1 right-1 flex h-10 w-10 cursor-pointer items-center justify-center rounded-full border-4 border-white bg-[#228EE5] text-white transition-transform hover:scale-110 dark:border-[#08152D]">
                      <FaCamera />
                    </button>
                  </div>
                  <div>
                     <p className="font-semibold">
                        Upload a new photo
                     </p>
                     <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                      JPG, PNG, or another image format. Max size: 5 MB.
                     </p>
                     <button type="button" onClick={() => fileInputRef.current?.click()} className="mt-3 cursor-pointer rounded-xl bg-[#228EE5] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#1676c7]">
                       Choose Image
                     </button>
                      <input type="file" accept="image/*" ref={fileInputRef} onChange={handleFileChange} className="hidden" />
                  </div>
                </div>
              {avatars.length > 0 && (
                <div className="mt-9">
                  <p className="mb-4 text-sm font-semibold">
                    Or choose a default avatar
                  </p>
                  <div className="flex flex-wrap gap-2">
                    {avatars.map((avatar) => {
                      const isSelected = !selectedFile && form.avatar_url === avatar.image_url;
                    
                      return (
                        <button key={avatar.id} type="button" onClick={() => handleDefaultAvatar(avatar)} title={avatar.name} className={`relative h-16 w-16 cursor-pointer overflow-hidden rounded-full border-2 transition-all hover:scale-110 ${ isSelected ? "border-[#228EE5] ring-4 ring-[#228EE5]/20" : "border-transparent hover:border-[#228EE5]/50"}`}>
                          <img src={avatar.image_url} alt={avatar.name} className="h-full w-full object-cover"/>
                          {isSelected && (
                            <span className="absolute inset-0 flex items-center justify-center bg-[#228EE5]/30 text-white">
                              <FaCheck />
                            </span>
                          )}
                        </button>
                      );
                    })}
                  </div>
                </div>
              )}
              </section>
              <div className="hidden w-px self-stretch bg-gray-200 dark:bg-white/10 lg:block" />
              <div className="h-px bg-gray-200 dark:bg-white/10 lg:hidden" />
          
              <section className="space-y-8">
                <h2 className="text-lg font-bold">
                  Personal information
                </h2>

                <div className="flex items-center justify-between gap-4 rounded-xl border border-gray-200 p-4 dark:border-white/10">
                  <div className="min-w-0">
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      Username
                    </p>
                    <p className="mt-1 truncate font-semibold">
                      {form.username || "Not set"}
                    </p>
                  </div>
                  <button type="button" onClick={() => {setEditingField("username"); setDraftValue(form.username); }} className="flex shrink-0 cursor-pointer items-center gap-2 rounded-lg border border-[#228EE5]/30 px-3 py-2 text-sm font-semibold text-[#228EE5] transition-colors hover:bg-[#228EE5]/10">
                    <FaPen />
                    Edit
                  </button>
                </div>

                <div className="flex items-center justify-between gap-4 rounded-xl border border-gray-200 p-4 dark:border-white/10">
                  <div className="min-w-0">
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      Full name
                    </p>
                    <p className="mt-1 truncate font-semibold">
                      {form.full_name || "Not set"}
                    </p>
                </div>
                  <button type="button" onClick={() => {setEditingField("full_name"); setDraftValue(form.full_name); }} className="flex shrink-0 cursor-pointer items-center gap-2 rounded-lg border border-[#228EE5]/30 px-3 py-2 text-sm font-semibold text-[#228EE5] transition-colors hover:bg-[#228EE5]/10">
                    <FaPen />
                    Edit
                  </button>
                </div>
              </section>

            </div>
            {error && (
              <Alert message={error} type="error" onClose={() => setError("")} /> )}
            
            {success && (
              <Alert message={success} type="success" onClose={() => setSuccess("")} /> )}

             <div className="flex flex-col-reverse gap-3 border-t border-gray-200 pt-6 dark:border-white/10 sm:flex-row sm:justify-end">
             <button type="button" onClick={() => navigate("/profile")} disabled={saving} className="cursor-pointer rounded-xl border border-gray-200 px-7 py-3 font-semibold transition-colors hover:bg-gray-100 disabled:cursor-not-allowed dark:border-white/10 dark:hover:bg-white/5">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="flex cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#228EE5] px-7 py-3 font-semibold text-white transition-all hover:bg-[#1676c7] disabled:cursor-not-allowed disabled:opacity-60">
                {saving ? (
                  <>
                  <span className="h-4 w-4 animate-spin rounded-full border-2 border-white/30 border-t-white" />
                    Saving...
                  </>
                ) : (
                  <>
                  <FaCheck />
                    Save changes
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>
      <div className="mt-20">
      <Footer />
      </div>

      {editingField && (
        <div className="fixed inset-0 z-[9999] flex items-center justify-center bg-black/50 px-4 " onClick={() => setEditingField(null)}>
          <div className="w-full max-w-md rounded-2xl border border-[#228EE5]/20 bg-white p-6 shadow-2xl dark:bg-[#0B1933]" onClick={(event) => event.stopPropagation()}>
            <div className="mb-6 flex items-center justify-between">
              <div className="ml-0.5">
                <h2 className="text-xl font-bold">
                  Edit {editingField === "username" ? "username" : "full name"}
                </h2>
                <p className="mt-1 text-sm text-gray-500 dark:text-gray-400">
                  Update your personal information.
                </p>
              </div>

            <button type="button" onClick={() => setEditingField(null)} className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-lg text-gray-500 transition-colors hover:bg-gray-100 dark:hover:bg-white/10" aria-label="Close">
              <FaXmark />
            </button>
           </div>
            <div>
              <label htmlFor="edit-profile-field" className="ml-1 mb-2 block text-sm font-semibold">
                {editingField === "username" ? "Username" : "Full name"}
              </label>
              <input autoFocus id="edit-profile-field" type="text" maxLength={editingField === "username" ? 32 : 20} value={draftValue} onChange={(event) => setDraftValue(event.target.value)}
                     placeholder={ editingField === "username" ? "Your username" : "Your full name"} className="w-full rounded-xl border border-gray-200 bg-[#F7FBFF] px-4 py-3 outline-none transition focus:border-[#228EE5] dark:border-white/10 dark:bg-[#030A1B]"
              />
                {editingField === "username" && (
                  <div className="ml-1 mt-4 space-y-2">
                    {usernameChecks.map((check) => (
                      <div key={check.label} className={`flex items-center gap-2 text-xs transition-colors ${ check.valid ? "text-green-500" : "text-red-500" }`}>
                        {check.valid ? ( <FaCheck className="shrink-0" /> ) : ( <FaXmark className="shrink-0" /> )}
                        <span>{check.label}</span>
                      </div>
                    ))}
                  </div>
                )}
                {editingField === "full_name" && (
                <div className="ml-1 mt-3 flex items-center justify-between">
                  <p className={`text-xs ${ isFullNameValid ? "text-green-500" : "text-red-500" }`}>
                    {isFullNameValid ? "Full name must be 2–20 characters" : draftValue.trim().length < 2 ? "Full name must contain at least 2 characters" : "Full name cannot exceed 20 characters"}
                  </p>

                  <p className={`text-xs ${ isFullNameValid ? "text-gray-500 dark:text-gray-400" : "text-red-500" }`}>
                    {form.full_name.length}/20
                  </p>
                </div>
                )}
            </div>

            <div className="mt-7 flex justify-end gap-3">
              <button type="button" onClick={() => setEditingField(null)} className="cursor-pointer rounded-xl border border-gray-200 px-5 py-2.5 text-sm font-semibold transition-colors hover:bg-gray-100 dark:border-white/10 dark:hover:bg-white/5">
                Cancel
              </button>
              <button type="button" disabled={ editingField === "username" ? !isUsernameValid : !isFullNameValid } onClick={() => { if (!editingField) return; setForm((previous) => ({ ...previous, [editingField]: draftValue, })); setError(""); setEditingField(null); }} 
                      className="cursor-pointer rounded-xl bg-[#228EE5] px-5 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-[#1676c7] disabled:cursor-not-allowed disabled:opacity-40 disabled:hover:bg-[#228EE5]">
                Done
              </button>
            </div>
          </div>
        </div>
      )}

    </main>
  );
}
