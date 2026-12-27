(function () {
  const config = window.LearningTrackingConfig;
  const LEARNER_TOKEN_KEY = "learning_learner_token";
  const LEARNER_EMAIL_KEY = "learning_learner_email";

  function assertConfig() {
    if (
      !config?.supabaseUrl ||
      config.supabaseUrl.includes("YOUR_PROJECT") ||
      !config?.supabaseAnonKey ||
      config.supabaseAnonKey.includes("YOUR_")
    ) {
      throw new Error(
        "Configure assets/tracking/config.js with your Supabase URL and anon key.",
      );
    }
  }

  let client;

  function getClient() {
    assertConfig();
    if (!client) {
      client = window.supabase.createClient(
        config.supabaseUrl,
        config.supabaseAnonKey,
      );
    }
    return client;
  }

  function decodeLearnerExp(token) {
    try {
      const [data] = token.split(".");
      const padded = data.replace(/-/g, "+").replace(/_/g, "/");
      const pad = padded.length % 4 === 0
        ? padded
        : padded + "=".repeat(4 - (padded.length % 4));
      const payload = JSON.parse(atob(pad));
      return payload.exp;
    } catch {
      return 0;
    }
  }

  function isLearnerTokenValid(token) {
    if (!token) return false;
    const exp = decodeLearnerExp(token);
    return exp > Math.floor(Date.now() / 1000);
  }

  function getLearnerToken() {
    const token = sessionStorage.getItem(LEARNER_TOKEN_KEY);
    if (!isLearnerTokenValid(token)) {
      clearLearnerSession();
      return null;
    }
    return token;
  }

  function getLearnerEmail() {
    return sessionStorage.getItem(LEARNER_EMAIL_KEY) || null;
  }

  function setLearnerSession(token, email) {
    sessionStorage.setItem(LEARNER_TOKEN_KEY, token);
    sessionStorage.setItem(LEARNER_EMAIL_KEY, email.toLowerCase().trim());
  }

  function clearLearnerSession() {
    sessionStorage.removeItem(LEARNER_TOKEN_KEY);
    sessionStorage.removeItem(LEARNER_EMAIL_KEY);
  }

  async function getSession() {
    const { data } = await getClient().auth.getSession();
    return data.session;
  }

  async function getUser() {
    const session = await getSession();
    return session?.user ?? null;
  }

  async function signInWithPassword(email, password) {
    const { data, error } = await getClient().auth.signInWithPassword({
      email: email.trim().toLowerCase(),
      password,
    });
    if (error) throw error;
    clearLearnerSession();
    return data.session;
  }

  async function signOut() {
    clearLearnerSession();
    await getClient().auth.signOut();
  }

  async function getProfile() {
    const user = await getUser();
    if (!user) return null;
    const { data, error } = await getClient()
      .from("profiles")
      .select("id, email, display_name, role")
      .eq("id", user.id)
      .maybeSingle();
    if (error) throw error;
    return data;
  }

  async function isAdminSession() {
    try {
      const profile = await getProfile();
      return Boolean(
        profile &&
          (profile.role === "admin" || profile.role === "reporter"),
      );
    } catch {
      return false;
    }
  }

  async function requireAdminSession(redirectPath) {
    const session = await getSession();
    if (!session) {
      const q = redirectPath
        ? `?redirect=${encodeURIComponent(redirectPath)}`
        : "";
      window.location.href = `./admin-login.html${q}`;
      return null;
    }
    const ok = await isAdminSession();
    if (!ok) {
      window.location.href = "./admin-login.html";
      return null;
    }
    return session;
  }

  window.LearningAuth = {
    getClient,
    getSession,
    getUser,
    signInWithPassword,
    signOut,
    getProfile,
    isAdminSession,
    requireAdminSession,
    getLearnerToken,
    getLearnerEmail,
    setLearnerSession,
    clearLearnerSession,
    isLearnerTokenValid,
    functionsBaseUrl() {
      assertConfig();
      return `${config.supabaseUrl.replace(/\/$/, "")}/functions/v1`;
    },
    getAccessToken: async () => {
      const mode = sessionStorage.getItem("learning_gate_mode");
      if (mode === "learner") {
        const learner = getLearnerToken();
        if (learner) return learner;
      }
      const session = await getSession();
      if (session?.access_token) return session.access_token;
      return getLearnerToken();
    },
    apikey() {
      return config.supabaseAnonKey;
    },
  };
})();