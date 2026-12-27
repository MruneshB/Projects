import { LightningElement, api } from 'lwc';

// A read-only path of stages. The parent passes the stage names and the index
// of the current one; the last stage is the finished state.
export default class StagePath extends LightningElement {
    @api stages = [];
    @api currentIndex = 0;

    get steps() {
        const last = this.stages.length - 1;
        return this.stages.map((name, index) => {
            const done = index < this.currentIndex || (index === last && this.currentIndex === last);
            const current = index === this.currentIndex && !done;
            let state = 'todo';
            if (done) state = 'done';
            else if (current) state = 'current';
            return {
                name,
                key: name,
                number: index + 1,
                done,
                className: `step step_${state}`,
                assistive: done ? 'Completed' : current ? 'Current stage' : 'Not started',
            };
        });
    }
}
