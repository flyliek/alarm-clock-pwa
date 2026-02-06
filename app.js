class AlarmApp {
    constructor() {
        this.alarms = [];
        this.currentAlarm = null;
        this.shakeCount = 0;
        this.requiredShakes = 100;
        this.mathProblems = [];
        this.audioContext = null;
        this.alarmSound = null;
        this.isRinging = false;
        this.settings = {
            verification: 'random',
            shakeIntensity: 20,
            mathDifficulty: 'medium',
            snoozeTime: 5
        };
        this.history = [];
        this.init();
    }

    init() {
        this.loadData();
        this.setupEventListeners();
        this.updateClock();
        this.renderAlarms();
        this.setupFullscreen();
        this.setup防关闭();
        this.checkAlarms();
        setInterval(() => this.updateClock(), 1000);
        setInterval(() => this.checkAlarms(), 5000);
    }

    loadData() {
        const savedAlarms = localStorage.getItem('alarms');
        const savedSettings = localStorage.getItem('settings');
        const savedHistory = localStorage.getItem('history');

        if (savedAlarms) {
            this.alarms = JSON.parse(savedAlarms);
        }

        if (savedSettings) {
            this.settings = { ...this.settings, ...JSON.parse(savedSettings) };
        }

        if (savedHistory) {
            this.history = JSON.parse(savedHistory);
        }

        this.updateSettingsUI();
    }

    saveData() {
        localStorage.setItem('alarms', JSON.stringify(this.alarms));
        localStorage.setItem('settings', JSON.stringify(this.settings));
        localStorage.setItem('history', JSON.stringify(this.history));
    }

    setupEventListeners() {
        // 导航按钮
        document.getElementById('add-alarm-btn').addEventListener('click', () => this.showScreen('alarm-setting-screen'));
        document.getElementById('settings-btn').addEventListener('click', () => this.showScreen('settings-screen'));
        document.getElementById('history-btn').addEventListener('click', () => this.showHistory());

        // 闹钟设置按钮
        document.getElementById('save-alarm-btn').addEventListener('click', () => this.saveAlarm());
        document.getElementById('cancel-alarm-btn').addEventListener('click', () => this.showScreen('main-screen'));

        // 设置按钮
        document.getElementById('save-settings-btn').addEventListener('click', () => this.saveSettings());
        document.getElementById('back-from-settings-btn').addEventListener('click', () => this.showScreen('main-screen'));

        // 历史记录按钮
        document.getElementById('clear-history-btn').addEventListener('click', () => this.clearHistory());
        document.getElementById('back-from-history-btn').addEventListener('click', () => this.showScreen('main-screen'));

        // 闹钟响铃按钮
        document.getElementById('snooze-btn').addEventListener('click', () => this.snoozeAlarm());

        // 验证任务按钮
        document.getElementById('task-submit-btn').addEventListener('click', () => this.submitTask());
        document.getElementById('task-skip-btn').addEventListener('click', () => this.skipTask());

        // 摇晃强度滑块
        const shakeIntensity = document.getElementById('shake-intensity');
        const intensityValue = document.getElementById('intensity-value');
        shakeIntensity.addEventListener('input', (e) => {
            intensityValue.textContent = e.target.value;
        });

        // 设备摇晃检测
        if (window.DeviceMotionEvent) {
            window.addEventListener('devicemotion', (e) => this.detectShake(e));
        }

        // 页面可见性变化
        document.addEventListener('visibilitychange', () => {
            if (document.hidden && this.isRinging) {
                this.requestFullscreen();
                this.setVolumeMax();
            }
        });

        // 键盘事件
        document.addEventListener('keydown', (e) => {
            if (e.key === 'Backspace' || e.key === 'Escape') {
                if (this.isRinging) {
                    e.preventDefault();
                }
            }
        });
    }

    updateClock() {
        const now = new Date();
        const hours = now.getHours().toString().padStart(2, '0');
        const minutes = now.getMinutes().toString().padStart(2, '0');
        const seconds = now.getSeconds().toString().padStart(2, '0');
        document.getElementById('clock-display').textContent = `${hours}:${minutes}:${seconds}`;
    }

    renderAlarms() {
        const alarmList = document.getElementById('alarm-list');
        alarmList.innerHTML = '';

        this.alarms.forEach((alarm, index) => {
            const alarmItem = document.createElement('div');
            alarmItem.className = 'alarm-item';

            const alarmTime = document.createElement('div');
            alarmTime.className = 'alarm-time';
            alarmTime.textContent = alarm.time;

            const alarmActions = document.createElement('div');
            alarmActions.className = 'alarm-actions';

            const toggle = document.createElement('div');
            toggle.className = `alarm-toggle ${alarm.enabled ? 'active' : ''}`;
            toggle.addEventListener('click', () => this.toggleAlarm(index));

            const deleteBtn = document.createElement('button');
            deleteBtn.textContent = '删除';
            deleteBtn.style.minWidth = '60px';
            deleteBtn.style.padding = '5px 10px';
            deleteBtn.style.fontSize = '0.8rem';
            deleteBtn.addEventListener('click', () => this.deleteAlarm(index));

            alarmActions.appendChild(toggle);
            alarmActions.appendChild(deleteBtn);
            alarmItem.appendChild(alarmTime);
            alarmItem.appendChild(alarmActions);
            alarmList.appendChild(alarmItem);
        });
    }

    showScreen(screenId) {
        const screens = document.querySelectorAll('.screen');
        screens.forEach(screen => screen.classList.remove('active'));
        document.getElementById(screenId).classList.add('active');
    }

    saveAlarm() {
        const time = document.getElementById('alarm-time').value;
        const weekdays = Array.from(document.querySelectorAll('.weekday:checked')).map(cb => parseInt(cb.value));

        if (!time) {
            alert('请选择时间');
            return;
        }

        const alarm = {
            id: Date.now(),
            time,
            weekdays: weekdays.length > 0 ? weekdays : [0, 1, 2, 3, 4, 5, 6],
            enabled: true
        };

        this.alarms.push(alarm);
        this.saveData();
        this.renderAlarms();
        this.showScreen('main-screen');
    }

    toggleAlarm(index) {
        this.alarms[index].enabled = !this.alarms[index].enabled;
        this.saveData();
        this.renderAlarms();
    }

    deleteAlarm(index) {
        this.alarms.splice(index, 1);
        this.saveData();
        this.renderAlarms();
    }

    checkAlarms() {
        const now = new Date();
        const currentHour = now.getHours().toString().padStart(2, '0');
        const currentMinute = now.getMinutes().toString().padStart(2, '0');
        const currentTime = `${currentHour}:${currentMinute}`;
        const currentDay = now.getDay();

        this.alarms.forEach(alarm => {
            if (alarm.enabled && alarm.time === currentTime && alarm.weekdays.includes(currentDay)) {
                this.triggerAlarm(alarm);
            }
        });
    }

    triggerAlarm(alarm) {
        this.currentAlarm = alarm;
        this.isRinging = true;
        this.requestFullscreen();
        this.playAlarmSound();
        this.showScreen('alarm-ringing-screen');
        document.getElementById('ringing-time').textContent = alarm.time;

        setTimeout(() => {
            this.startVerificationTask();
        }, 3000);
    }

    playAlarmSound() {
        if (!this.audioContext) {
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
        }

        const oscillator = this.audioContext.createOscillator();
        const gainNode = this.audioContext.createGain();

        oscillator.connect(gainNode);
        gainNode.connect(this.audioContext.destination);

        oscillator.frequency.setValueAtTime(800, this.audioContext.currentTime);
        oscillator.type = 'sine';

        gainNode.gain.setValueAtTime(0.5, this.audioContext.currentTime);

        oscillator.start();

        // 模拟闹钟声音
        let time = this.audioContext.currentTime;
        for (let i = 0; i < 10; i++) {
            gainNode.gain.exponentialRampToValueAtTime(0.01, time + 0.5);
            gainNode.gain.exponentialRampToValueAtTime(0.5, time + 1);
            time += 1;
        }

        oscillator.stop(time);
        this.alarmSound = oscillator;
    }

    stopAlarmSound() {
        if (this.alarmSound) {
            try {
                this.alarmSound.stop();
            } catch (e) {
                // 忽略已停止的音频
            }
        }
        this.isRinging = false;
    }

    snoozeAlarm() {
        this.stopAlarmSound();
        this.showScreen('main-screen');

        const snoozeMinutes = this.settings.snoozeTime;
        const now = new Date();
        now.setMinutes(now.getMinutes() + snoozeMinutes);

        const snoozeHour = now.getHours().toString().padStart(2, '0');
        const snoozeMinute = now.getMinutes().toString().padStart(2, '0');
        const snoozeTime = `${snoozeHour}:${snoozeMinute}`;

        const snoozeAlarm = {
            id: Date.now(),
            time: snoozeTime,
            weekdays: [now.getDay()],
            enabled: true,
            isSnooze: true
        };

        this.alarms.push(snoozeAlarm);
        this.saveData();
        this.renderAlarms();

        this.addHistoryEntry('snooze', snoozeTime);
    }

    startVerificationTask() {
        let taskType = this.settings.verification;
        if (taskType === 'random') {
            taskType = Math.random() > 0.5 ? 'shake' : 'math';
        }

        this.showScreen('verification-screen');

        if (taskType === 'shake') {
            this.setupShakeTask();
        } else {
            this.setupMathTask();
        }
    }

    setupShakeTask() {
        this.shakeCount = 0;
        const taskContainer = document.getElementById('task-container');
        taskContainer.innerHTML = `
            <div class="shake-task">
                <h3>摇晃手机 ${this.requiredShakes} 次</h3>
                <div class="shake-counter">${this.shakeCount}/${this.requiredShakes}</div>
                <p>请用力摇晃手机直到计数器达到目标值</p>
            </div>
        `;
    }

    detectShake(e) {
        if (!this.isRinging) return;

        const acceleration = e.accelerationIncludingGravity;
        const shakeIntensity = Math.sqrt(
            acceleration.x * acceleration.x +
            acceleration.y * acceleration.y +
            acceleration.z * acceleration.z
        );

        if (shakeIntensity > this.settings.shakeIntensity) {
            this.shakeCount++;
            const counter = document.querySelector('.shake-counter');
            if (counter) {
                counter.textContent = `${this.shakeCount}/${this.requiredShakes}`;
            }

            if (this.shakeCount >= this.requiredShakes) {
                this.completeTask();
            }
        }
    }

    setupMathTask() {
        this.mathProblems = [];
        const taskContainer = document.getElementById('task-container');
        let taskHTML = '';

        for (let i = 0; i < 3; i++) {
            const problem = this.generateMathProblem();
            this.mathProblems.push(problem);
            taskHTML += `
                <div class="task-item">
                    <div class="math-problem">${problem.question}</div>
                    <input type="number" class="math-answer" placeholder="请输入答案">
                </div>
            `;
        }

        taskContainer.innerHTML = taskHTML;
    }

    generateMathProblem() {
        const operators = ['+', '-', '*', '/'];
        let num1, num2, operator, answer;

        do {
            num1 = Math.floor(Math.random() * 50) + 1;
            num2 = Math.floor(Math.random() * 50) + 1;
            operator = operators[Math.floor(Math.random() * operators.length)];

            switch (operator) {
                case '+':
                    answer = num1 + num2;
                    break;
                case '-':
                    answer = num1 - num2;
                    break;
                case '*':
                    answer = num1 * num2;
                    break;
                case '/':
                    num1 = num1 * num2;
                    answer = num1 / num2;
                    break;
            }
        } while (answer < 0 || !Number.isInteger(answer));

        return {
            question: `${num1} ${operator} ${num2} = ?`,
            answer
        };
    }

    submitTask() {
        if (this.mathProblems.length > 0) {
            this.checkMathAnswers();
        } else if (this.shakeCount >= this.requiredShakes) {
            this.completeTask();
        }
    }

    checkMathAnswers() {
        const answers = Array.from(document.querySelectorAll('.math-answer'));
        let allCorrect = true;

        answers.forEach((input, index) => {
            const userAnswer = parseInt(input.value);
            if (userAnswer !== this.mathProblems[index].answer) {
                allCorrect = false;
                input.style.borderColor = '#FF6B6B';
            } else {
                input.style.borderColor = '#4ECDC4';
            }
        });

        if (allCorrect) {
            this.completeTask();
        } else {
            alert('请检查答案是否正确');
        }
    }

    completeTask() {
        this.stopAlarmSound();
        this.isRinging = false;
        this.showScreen('main-screen');
        this.addHistoryEntry('success', this.currentAlarm.time);

        // 移除临时的稍后提醒闹钟
        this.alarms = this.alarms.filter(alarm => !alarm.isSnooze);
        this.saveData();
        this.renderAlarms();
    }

    skipTask() {
        // 跳过任务功能可以根据需要实现
    }

    saveSettings() {
        const verification = document.querySelector('input[name="verification"]:checked').value;
        const shakeIntensity = parseInt(document.getElementById('shake-intensity').value);
        const mathDifficulty = document.getElementById('math-difficulty').value;
        const snoozeTime = parseInt(document.getElementById('snooze-time').value);

        this.settings = {
            verification,
            shakeIntensity,
            mathDifficulty,
            snoozeTime
        };

        this.saveData();
        this.showScreen('main-screen');
    }

    updateSettingsUI() {
        document.querySelector(`input[name="verification"][value="${this.settings.verification}"]`).checked = true;
        document.getElementById('shake-intensity').value = this.settings.shakeIntensity;
        document.getElementById('intensity-value').textContent = this.settings.shakeIntensity;
        document.getElementById('math-difficulty').value = this.settings.mathDifficulty;
        document.getElementById('snooze-time').value = this.settings.snoozeTime;
    }

    showHistory() {
        const historyContainer = document.getElementById('history-container');
        historyContainer.innerHTML = '';

        if (this.history.length === 0) {
            historyContainer.innerHTML = '<p>暂无历史记录</p>';
            this.showScreen('history-screen');
            return;
        }

        this.history.slice(-20).reverse().forEach(entry => {
            const historyItem = document.createElement('div');
            historyItem.className = 'history-item';

            const historyTime = document.createElement('div');
            historyTime.className = 'history-time';
            historyTime.textContent = entry.time;

            const historyStatus = document.createElement('div');
            historyStatus.className = 'history-status';
            if (entry.type === 'success') {
                historyStatus.textContent = '成功起床';
            } else if (entry.type === 'snooze') {
                historyStatus.textContent = '稍后提醒';
            }

            historyItem.appendChild(historyTime);
            historyItem.appendChild(historyStatus);
            historyContainer.appendChild(historyItem);
        });

        this.showScreen('history-screen');
    }

    addHistoryEntry(type, alarmTime) {
        const entry = {
            id: Date.now(),
            time: new Date().toLocaleString(),
            alarmTime,
            type
        };

        this.history.push(entry);
        this.saveData();
    }

    clearHistory() {
        this.history = [];
        this.saveData();
        this.showHistory();
    }

    setupFullscreen() {
        this.requestFullscreen();
        document.addEventListener('fullscreenchange', () => {
            if (!document.fullscreenElement && this.isRinging) {
                this.requestFullscreen();
            }
        });
    }

    requestFullscreen() {
        const elem = document.documentElement;
        if (elem.requestFullscreen) {
            elem.requestFullscreen();
        } else if (elem.webkitRequestFullscreen) {
            elem.webkitRequestFullscreen();
        } else if (elem.msRequestFullscreen) {
            elem.msRequestFullscreen();
        }
    }

    setup防关闭() {
        // 禁用手势导航（在支持的浏览器中）
        document.addEventListener('touchstart', (e) => {
            if (this.isRinging && e.touches.length > 1) {
                e.preventDefault();
            }
        }, { passive: false });

        // 禁用返回按钮
        window.history.pushState(null, null, window.location.href);
        window.onpopstate = () => {
            if (this.isRinging) {
                window.history.pushState(null, null, window.location.href);
            }
        };
    }

    setVolumeMax() {
        if (!this.audioContext) {
            this.audioContext = new (window.AudioContext || window.webkitAudioContext)();
        }
        // 在实际应用中，可能需要用户交互才能设置音量
    }
}

// 初始化应用
window.onload = function() {
    new AlarmApp();
};