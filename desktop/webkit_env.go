package main

const (
	envWebKitDisableDMABUF      = "WEBKIT_DISABLE_DMABUF_RENDERER"
	envLibGLAlwaysSoftware      = "LIBGL_ALWAYS_SOFTWARE"
	envWebKitDisableCompositing = "WEBKIT_DISABLE_COMPOSITING_MODE"
	flagSoftwareRender          = "--software-render"
)

func applyLinuxWebKitEnv(
	args []string,
	lookupEnv func(string) (string, bool),
	setEnv func(string, string) error,
) {
	if _, ok := lookupEnv(envWebKitDisableDMABUF); !ok {
		_ = setEnv(envWebKitDisableDMABUF, "1")
	}
	if hasArg(args, flagSoftwareRender) {
		if _, ok := lookupEnv(envLibGLAlwaysSoftware); !ok {
			_ = setEnv(envLibGLAlwaysSoftware, "1")
		}
		if _, ok := lookupEnv(envWebKitDisableCompositing); !ok {
			_ = setEnv(envWebKitDisableCompositing, "1")
		}
	}
}

func hasArg(args []string, target string) bool {
	for _, arg := range args {
		if arg == target {
			return true
		}
	}
	return false
}
