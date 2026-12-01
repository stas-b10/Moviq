
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FaArrowLeft, FaCamera, FaCheck } from "react-icons/fa6";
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
  const [previewUrl, setPreviewUrl] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");
  const [success, setSuccess] = useState("");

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

  useEffect(() => {
    if (!selectedFile) {
      setPreviewUrl("");
      return;
    }

    const objectUrl = URL.createObjectURL(selectedFile);
    setPreviewUrl(objectUrl);

    return () => URL.revokeObjectURL(objectUrl);
  }, [selectedFile]);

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

    setSelectedFile(file);
  };

  const handleDefaultAvatar = (avatar: Avatar) => {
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

    if (!username) {
      setError("Username is required.");
      return;
    }

    if (!/^[a-zA-Z0-9_.]{3,20}$/.test(username)) {
      setError(
        "Username must be 3–20 characters and contain only letters, numbers, underscores, or periods."
      );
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
                <div>
                  <label htmlFor="username" className="mb-2 block text-sm font-semibold">
                    Username
                  </label>
                  <input type="text" id="username" name="username" value={form.username} onChange={(event) => setForm((previous) => ({ ...previous, username: event.target.value }))}
                        maxLength={20}
                        required
                        placeholder="Your username"
                        className="w-full rounded-xl border border-gray-200 bg-[#F7FBFF] px-4 py-3 outline-none transition focus:border-[#228EE5] dark:border-white/10 dark:bg-[#030A1B]"
                    />
                    <p className="mt-2 text-xs text-gray-500 dark:text-gray-400">
                       3–20 characters. Letters, numbers, underscores, and periods.
                    </p>
                </div>
                <div>
                  <label htmlFor="full_name" className="mb-2 block text-sm font-semibold">
                    Full name
                  </label>
                  <input type="text" id="full_name" name="full_name" value={form.full_name} onChange={(event) => setForm((previous) => ({ ...previous, full_name: event.target.value }))}
                        maxLength={50}
                        placeholder="Your full name"
                        className="w-full rounded-xl border border-gray-200 bg-[#F7FBFF] px-4 py-3 outline-none transition focus:border-[#228EE5] dark:border-white/10 dark:bg-[#030A1B]"
                  />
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
    </main>
  );
}
