(() => {
    const pack = new URL('./index.pck', document.baseURI);
    const parts = ["index-2fee7f3cf63fe6a5-0.bin", "index-2fee7f3cf63fe6a5-1.bin", "index-2fee7f3cf63fe6a5-2.bin", "index-2fee7f3cf63fe6a5-3.bin"];
    const originalFetch = window.fetch.bind(window);
    window.fetch = async (input, options) => {
        const url = new URL(input instanceof Request ? input.url : input, document.baseURI);
        if (url.origin !== pack.origin || url.pathname !== pack.pathname) {
            return originalFetch(input, options);
        }
        let part = 0;
        let reader;
        const stream = new ReadableStream({
            async pull(controller) {
                while (part < parts.length) {
                    if (!reader) {
                        const response = await originalFetch(new URL(parts[part], pack), options);
                        if (!response.ok || !response.body) {
                            throw new Error('Could not load game data part ' + (part + 1));
                        }
                        reader = response.body.getReader();
                    }
                    const next = await reader.read();
                    if (!next.done) {
                        controller.enqueue(next.value);
                        return;
                    }
                    reader = undefined;
                    part++;
                }
                controller.close();
            },
            cancel(reason) {
                return reader?.cancel(reason);
            },
        });
        return new Response(stream, { headers: { 'Content-Length': '126591224' } });
    };
})();
