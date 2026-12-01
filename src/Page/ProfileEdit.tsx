
import { useEffect, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { FaArrowLeft, FaCamera, FaCheck } from "react-icons/fa6";
import { supabase } from "../utils/supabase";
import type { Avatar, ProfileForm } from "../utils/types/profile_edit";
import Footer from "../components/Footer";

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
    <main className="min-h-screen bg-[#EBFAFF] px-4 pb-0 pt-28 text-[#091E51] dark:bg-[#030A1B] dark:text-white">
      <div className="mx-auto max-w-[1500px]">
        <button
          type="button"
          onClick={() => navigate("/profile")}
          className="mb-8 flex cursor-pointer items-center gap-2 rounded-xl px-3 py-2 text-sm font-semibold text-[#091E51] transition-colors hover:bg-black/5 dark:text-white dark:hover:bg-white/10"
        >
          <FaArrowLeft />
          Back to profile
        </button>

        <div className="rounded-3xl border border-[#091E51]/10 bg-white p-6 shadow-xl shadow-[#091E51]/5 dark:border-white/10 dark:bg-[#08152D] sm:p-10">
          <div className="mb-9">
            <h1 className="text-3xl font-bold space-grotesk-bold sm:text-4xl">
              Edit profile
            </h1>
            <p className="mt-2 text-sm text-gray-500 dark:text-gray-400">
              Update your personal information and profile picture.
            </p>
          </div>

          <form onSubmit={handleSave} className="space-y-9">
            <div className="grid grid-cols-1 gap-8 lg:grid-cols-[minmax(0,1fr)_1px_minmax(0,1fr)] lg:gap-10">
              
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
