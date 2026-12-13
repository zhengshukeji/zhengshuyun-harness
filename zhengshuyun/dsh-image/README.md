---
description: "Generate, edit, and recover images in Integer Cloud Desktop and maintain the bundled image tool."
kind: "package-bundle"
---

# Integer Cloud AI Image

English | [中文](README.zh.md)

## Summary

Generate an image in an Integer Cloud Desktop conversation or edit an existing image and save a copy. The desktop app includes the tool and enables it by default on first use. You can turn it off or back on in Settings → Plugin management.

## Table of Contents

- [Use this package](#use-this-package)
- [Understand the implementation](#understand-the-implementation)
- [Model Experience](#model-experience)
- [Known Limitations and Deferred Work](#known-limitations-and-deferred-work)
- [Dev Note](#dev-note)

<a id="use-this-package"></a>
## Use this package

The desktop app [migrates existing settings automatically](../../docs/upgrade-guide/v0.2.3-alpha.4/zhengshuyun-dsh-image/guide.md). You can leave the existing plugin installed. Sign in to Integer Cloud, select an API key with access to image models, and describe the image in chat.

- For generation (`generate_image`), try “Create a portrait coffee shop poster with a pale beige background, sunlight falling on an iced Americano, and the words ‘Slow down today’ at the top.”
- For editing (`edit_image`), try “Turn coffee.png in the session directory into a watercolor. Keep the logo on the cup and the original composition.”

**When you select a model and submit, the platform charges for one image at that model’s price.** Skipping the question or refreshing the model list generates no image. Both tools share a 10-minute model cache per key. If the key changes during selection, the tool asks you to choose again.

The tool saves the image in the session directory and displays it in chat. If the directory write fails, save the chat attachment. If you stop waiting or receive no file, check [creation history](https://zhengshuyun.com/console/ai/creation-tasks) first and download the original within 24 hours of generation. Generating again incurs a separate charge.

<a id="understand-the-implementation"></a>
## Understand the implementation

<details>
<summary>Loading and request handling</summary>

The [brand build configuration](../dsh-brand/desktop-build.mjs) points to this directory. The [development app](../../apps/desktop/scripts/development-project.ts) links it directly. The packaging step copies the runtime files listed in the [manifest](package.json) under `files`. [Desktop startup](../../apps/desktop/src/project-manager.ts) records initialization and respects subsequent user choices. The [bundle patch](cordis.patch.yml) loads `dsh-image`.

The [tool entry point](index.js) handles model selection and saves images. The [request module](image-request.js) prefers asynchronous submission and checks the task ID every five seconds. If submission loses the connection, it retries once with the original API key, endpoint, request content, and idempotency key. A failed query or download never triggers another generation.

</details>

<a id="model-experience"></a>
## Model Experience

The tool descriptions instruct the assistant to include text and layout in the prompt and deliver the generated image unchanged. The assistant should edit it further only on explicit request.

<a id="known-limitations-and-deferred-work"></a>
## Known Limitations and Deferred Work

- Each input image can be up to 25 MiB. For a local edit, provide a transparent PNG mask. Transparent areas mark the region to change. A masked edit only lists models with a synchronous editing endpoint. The model must also support masks.
- The default wait for generation is 10 minutes. The platform can still complete and charge for a task after cancellation of the wait or a timeout. Keep the task and request IDs from the error message for troubleshooting.

<a id="dev-note"></a>
## Dev Note

Maintain the source only in `zhengshuyun/dsh-image/` in this repository. The tool ships with Integer Cloud Desktop. List any new runtime files in `package.json` under `files`. Run `node zhengshuyun/dsh-image/check.mjs` from the repository root for an offline check. The installer excludes the check script and documentation.
