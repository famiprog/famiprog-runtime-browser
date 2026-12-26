export class Timer {

    durationMs = 1000;
    runOnce = true;
    onFire?: () => void;
    
    protected timerRegistration?: ReturnType<typeof setTimeout>;

    start() {
        if (!this.onFire) {
            throw new Error("Please set the callback `onDurationFinished`");
        }
        if (this.isRunning()) {
            return;
        }
        if (this.runOnce) {
            this.timerRegistration = setTimeout(this.onFire, this.durationMs);
        } else {
            this.timerRegistration = setInterval(this.onFire, this.durationMs);
        }
    }

    stop() {
        if (this.runOnce) {
            clearTimeout(this.timerRegistration);
        } else {
            clearInterval(this.timerRegistration);
        }
        this.timerRegistration = undefined;
    }

    isRunning() {
        return this.timerRegistration !== undefined;
    }
}