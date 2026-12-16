interface Profile {
  id: number;
  displayName: string;
  gender: string;
  birthday: string | null;
  year: string;
  major: string;
  bio: string;
  photoUrl: string | null;
  isPublic: boolean;
  notificationsEnabled: boolean;
  goals: string[];
  vibes: string[];
  interests: string[];
}

const profile = ref<Profile | null>(null);
const isCheckingProfile = ref(true);

export const useProfile = () => {
  const {
    public: { apiBase },
  } = useRuntimeConfig();

  // Resolves to false when the request failed, which is not the same as the
  // user having no profile (profile is null, resolves to true).
  const fetchProfile = async (): Promise<boolean> => {
    if (profile.value) {
      return true;
    }

    try {
      const data = await $fetch<Profile | null>(`${apiBase}/profile`, {
        credentials: "include",
      });

      profile.value = data;
      return true;
    } catch (e) {
      console.log("Failed to fetch profile:", e);
      return false;
    } finally {
      isCheckingProfile.value = false;
    }
  };

  const createProfile = async (data: Omit<Profile, "id">) => {
    const created = await $fetch<Profile>(`${apiBase}/profile`, {
      method: "POST",
      credentials: "include",
      body: data,
    });
    profile.value = created;
  };

  const updateProfile = async (updates: any) => {
    const data = await $fetch<Profile>(`${apiBase}/profile`, {
      method: "PUT",
      credentials: "include",
      body: updates,
    });
    profile.value = data;
  };

  return {
    profile: readonly(profile),
    fetchProfile,
    createProfile,
    isCheckingProfile,
    updateProfile,
  };
};
