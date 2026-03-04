declare module '@novnc/novnc' {
    export default class RFB extends EventTarget {
        constructor(target: HTMLElement, urlOrChannel: string | WebSocket, options?: {
            credentials?: { password?: string; username?: string; target?: string };
            shared?: boolean;
            repeaterID?: string;
            wsProtocols?: string[];
            showDotCursor?: boolean;
        });

        // Properties
        viewOnly: boolean;
        focusOnClick: boolean;
        clipViewport: boolean;
        dragViewport: boolean;
        scaleViewport: boolean;
        resizeSession: boolean;
        showDotCursor: boolean;
        background: string;
        qualityLevel: number;
        compressionLevel: number;
        capabilities: { power: boolean };
        readonly clippingViewport: boolean;

        // Methods
        disconnect(): void;
        sendCredentials(credentials: { password?: string; username?: string; target?: string }): void;
        sendCtrlAltDel(): void;
        sendKey(keysym: number, code: string | null, down?: boolean): void;
        focus(options?: FocusOptions): void;
        blur(): void;
        machineShutdown(): void;
        machineReboot(): void;
        machineReset(): void;
        clipboardPasteFrom(text: string): void;
        getImageData(): ImageData;
        toDataURL(type?: string, encoderOptions?: number): string;
        toBlob(callback: (blob: Blob | null) => void, type?: string, quality?: number): void;
    }
}
