export default defineNuxtRouteMiddleware(async () => {
  const { profile, fetchProfile } = useProfile();

  // Don't mistake a failed request for a new user and send them to /start.
  if (!(await fetchProfile())) {
    return abortNavigation(
      createError({
        statusCode: 503,
        statusMessage: "We couldn't load your profile",
        message: "Check your connection, then refresh the page.",
        fatal: true,
      }),
    );
  }

  if (!profile.value) {
    return navigateTo("/start");
  }
});
