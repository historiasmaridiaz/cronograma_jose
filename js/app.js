// ==========================================
// ESTADO GLOBAL Y DATOS
// ==========================================
const palette = ["#6366f1", "#10b981", "#f59e0b", "#f43f5e", "#0ea5e9", "#8b5cf6", "#ec4899", "#14b8a6"];
const dayLabels = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];

let habitsConfig = [
    { id: 'h1', name: "Meditar", activeDays: [1,2,3,4,5], color: palette[5] },
    { id: 'h2', name: "Ejercicio", activeDays: [1,3,5], color: palette[1] },
    { id: 'h3', name: "Lectura Nocturna", activeDays: [0,1,2,3,4,5,6], color: palette[0] }
];

let calendarEvents = [];
let calendarInstance = null;
let gridTable = null;

// Instancias ApexCharts
let chartDayRadial, chartDayTimeline, chartWeekBar, chartMonthScatter, chartMonthRadar;

// Cargar LocalStorage
const savedConfig = localStorage.getItem('habitPro_Config');
if (savedConfig) habitsConfig = JSON.parse(savedConfig);
const savedEvents = localStorage.getItem('habitPro_Events');
if (savedEvents) calendarEvents = JSON.parse(savedEvents);


// ==========================================
// INICIALIZACIÓN PRINCIPAL
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
    updateHeaderDate();
    initFullCalendar();
    initGridTable();
    initApexCharts(); // Solo instancia la base, datos se renderizan al cambiar pestaña
    
    // Configurar modal
    setupModalColors();
    setupModalDays();
});

function updateHeaderDate() {
    const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    document.getElementById('header-date').innerText = new Date().toLocaleDateString('es-ES', options);
}

// NAVEGACIÓN TABS
window.switchTab = function(tabId, element) {
    // UI Nav
    document.querySelectorAll('.nav-item').forEach(el => {
        el.classList.remove('active', 'bg-slate-700/50', 'text-white', 'border-l-4', 'border-primary');
        el.classList.add('text-slate-300');
    });
    element.classList.add('active', 'bg-slate-700/50', 'text-white', 'border-l-4', 'border-primary');
    
    // Header Title
    document.getElementById('header-title').innerText = element.innerText.trim();

    // Content
    document.querySelectorAll('.tab-content').forEach(el => {
        el.classList.add('hidden');
        el.classList.remove('block');
    });
    const target = document.getElementById(tabId);
    target.classList.remove('hidden');
    target.classList.add('block');

    // Disparadores específicos
    if(tabId === 'tab-calendar' && calendarInstance) {
        calendarInstance.render();
        updateSidebarEvents(calendarInstance.getDate());
    } else if(tabId === 'tab-dash-day') {
        renderDashDay();
    } else if(tabId === 'tab-dash-week') {
        renderDashWeek();
    } else if(tabId === 'tab-dash-month') {
        renderDashMonth();
    } else if(tabId === 'tab-ai-analyzer') {
        generateAIInsights();
    }
}

// ==========================================
// 1. FULLCALENDAR & DRAG/DROP
// ==========================================
function initFullCalendar() {
    const containerEl = document.getElementById('external-events');
    const calendarEl = document.getElementById('calendar');

    // Inicializar Draggable
    new FullCalendar.Draggable(containerEl, {
        itemSelector: '.external-event',
        eventData: function(eventEl) {
            return {
                title: eventEl.innerText,
                backgroundColor: eventEl.style.backgroundColor,
                borderColor: eventEl.style.backgroundColor,
                duration: '00:30',
                extendedProps: {
                    habitId: eventEl.getAttribute('data-habit-id'),
                    completed: false,
                    originalColor: eventEl.style.backgroundColor
                }
            };
        }
    });

    calendarInstance = new FullCalendar.Calendar(calendarEl, {
        initialView: 'timeGridDay',
        locale: 'es',
        headerToolbar: { left: 'prev,next today', center: 'title', right: 'timeGridDay,timeGridWeek' },
        slotMinTime: '05:00:00',
        slotMaxTime: '24:00:00',
        allDaySlot: false,
        editable: true,
        droppable: true,
        events: calendarEvents,
        height: '100%',
        nowIndicator: true,
        
        eventReceive: function(info) {
            info.event.setProp('id', 'evt_' + Date.now());
            saveEvents();
            updateSidebarEvents(calendarInstance.getDate());
        },
        eventDrop: function(info) { saveEvents(); },
        eventResize: function(info) { saveEvents(); },
        eventClick: function(info) {
            const isCompleted = info.event.extendedProps.completed;
            const newStatus = !isCompleted;
            info.event.setExtendedProp('completed', newStatus);
            
            if (newStatus) {
                info.event.setProp('backgroundColor', '#10b981'); // success emerald
                info.event.setProp('borderColor', '#10b981');
                if(!info.event.title.includes('✓')) {
                    info.event.setProp('title', '✓ ' + info.event.title);
                }
            } else {
                info.event.setProp('backgroundColor', info.event.extendedProps.originalColor);
                info.event.setProp('borderColor', info.event.extendedProps.originalColor);
                info.event.setProp('title', info.event.title.replace('✓ ', ''));
            }
            saveEvents();
        },
        datesSet: function(dateInfo) {
            updateSidebarEvents(calendarInstance.getDate());
        }
    });

    calendarInstance.render();
    
    // Colorear guardados
    calendarInstance.getEvents().forEach(evt => {
        if(evt.extendedProps.completed) {
            evt.setProp('backgroundColor', '#10b981');
            evt.setProp('borderColor', '#10b981');
            if(!evt.title.includes('✓')) evt.setProp('title', '✓ ' + evt.title);
        }
    });
}

function saveEvents() {
    const events = calendarInstance.getEvents().map(e => {
        return {
            id: e.id, title: e.title, start: e.startStr, end: e.endStr,
            backgroundColor: e.backgroundColor, borderColor: e.borderColor,
            extendedProps: e.extendedProps
        };
    });
    localStorage.setItem('habitPro_Events', JSON.stringify(events));
}

function updateSidebarEvents(dateObj) {
    const dow = dateObj.getDay();
    const dateStr = dateObj.toISOString().split('T')[0];
    const container = document.getElementById('external-events');
    container.innerHTML = '';
    
    const eventsToday = calendarInstance.getEvents().filter(e => e.startStr.startsWith(dateStr));
    const scheduledIds = eventsToday.map(e => e.extendedProps.habitId);
    
    let added = 0;
    habitsConfig.forEach(h => {
        if (h.activeDays.includes(dow) && !scheduledIds.includes(String(h.id))) {
            const el = document.createElement('div');
            el.className = 'external-event';
            el.innerText = h.name;
            el.style.backgroundColor = h.color;
            el.setAttribute('data-habit-id', h.id);
            container.appendChild(el);
            added++;
        }
    });
    
    if(added === 0) {
        container.innerHTML = `
        <div class="text-center p-4 rounded-lg bg-emerald-500/10 border border-emerald-500/30">
            <i class="fa-solid fa-check-double text-emerald-400 text-3xl mb-2"></i>
            <p class="text-emerald-400 font-medium text-sm">Agenda limpia.</p>
        </div>`;
    }
}

window.clearCalendar = function() {
    if(confirm('¿Eliminar todos los eventos programados en el calendario?')) {
        calendarInstance.removeAllEvents();
        saveEvents();
        updateSidebarEvents(calendarInstance.getDate());
    }
}

// ==========================================
// 2. APEXCHARTS E INICIALIZACIÓN
// ==========================================
const commonChartOptions = {
    chart: { background: 'transparent', toolbar: { show: false }, animations: { enabled: true, easing: 'easeinout', speed: 800 } },
    theme: { mode: 'dark' },
    grid: { borderColor: '#334155', strokeDashArray: 4 }
};

function initApexCharts() {
    // Día Radial
    chartDayRadial = new ApexCharts(document.querySelector("#dayRadialChart"), {
        ...commonChartOptions,
        series: [0],
        chart: { type: 'radialBar', height: 250 },
        plotOptions: { radialBar: { hollow: { size: '65%' }, track: { background: '#1e293b' }, dataLabels: { value: { color: '#fff', fontSize: '30px' } } } },
        labels: ['Progreso'],
        colors: ['#10b981']
    });
    chartDayRadial.render();

    // Día Timeline
    chartDayTimeline = new ApexCharts(document.querySelector("#dayTimelineChart"), {
        ...commonChartOptions,
        series: [{ data: [] }],
        chart: { type: 'rangeBar', height: 250 },
        plotOptions: { bar: { horizontal: true } },
        xaxis: { type: 'datetime' },
        tooltip: { x: { format: 'HH:mm' } }
    });
    chartDayTimeline.render();

    // Semana Bar
    chartWeekBar = new ApexCharts(document.querySelector("#weekBarChart"), {
        ...commonChartOptions,
        series: [{ name: 'Cumplidos', data: [] }],
        chart: { type: 'bar', height: 350 },
        plotOptions: { bar: { borderRadius: 6, columnWidth: '50%' } },
        colors: ['#6366f1'],
        xaxis: { categories: ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'] },
        yaxis: { labels: { formatter: (val) => Math.floor(val) } }
    });
    chartWeekBar.render();

    // Mes Scatter
    chartMonthScatter = new ApexCharts(document.querySelector("#monthScatterChart"), {
        ...commonChartOptions,
        series: [{ name: 'Éxito', data: [] }],
        chart: { type: 'scatter', height: 300, zoom: { enabled: false } },
        colors: ['#f59e0b'],
        xaxis: { type: 'numeric', min: 1, max: 31, tickAmount: 10, title: { text: 'Día del Mes' } },
        yaxis: { min: 0, max: 100, title: { text: '% Cumplido' } },
        markers: { size: 6, hover: { sizeOffset: 3 } }
    });
    chartMonthScatter.render();
    
    // Mes Radar (Agrupado por Hábito)
    chartMonthRadar = new ApexCharts(document.querySelector("#monthRadarChart"), {
        ...commonChartOptions,
        series: [{ name: 'Completados', data: [] }],
        chart: { type: 'radar', height: 350 },
        labels: [],
        stroke: { width: 2 },
        fill: { opacity: 0.2 },
        markers: { size: 4 },
        colors: ['#8b5cf6']
    });
    chartMonthRadar.render();
}

function getEventsRange(start, end) {
    return calendarInstance.getEvents().filter(e => {
        let d = new Date(e.startStr);
        return d >= start && d <= end;
    });
}

function renderDashDay() {
    const t = new Date(); t.setHours(0,0,0,0);
    const endT = new Date(t); endT.setDate(endT.getDate()+1);
    
    const events = getEventsRange(t, endT);
    const total = events.length;
    const completed = events.filter(e => e.extendedProps.completed).length;
    
    document.getElementById('day-scheduled').innerText = total;
    document.getElementById('day-completed').innerText = completed;
    let rate = total>0 ? Math.round((completed/total)*100) : 0;
    document.getElementById('day-rate').innerText = rate + '%';
    
    chartDayRadial.updateSeries([rate]);

    // Timeline format para ApexCharts rangeBar: { x: 'Nombre', y: [timeStart, timeEnd], fillColor: '...' }
    let timelineData = events.map(e => {
        return {
            x: e.title.replace('✓ ', ''),
            y: [new Date(e.startStr).getTime(), new Date(e.endStr || e.startStr).getTime() + (30*60000)], // default +30m si no hay end
            fillColor: e.extendedProps.completed ? '#10b981' : e.extendedProps.originalColor
        };
    });
    chartDayTimeline.updateSeries([{ data: timelineData }]);
}

function renderDashWeek() {
    const t = new Date();
    const currentDay = t.getDay(); 
    const distanceToMonday = currentDay === 0 ? 6 : currentDay - 1;
    
    const startOfWeek = new Date(t); startOfWeek.setDate(t.getDate() - distanceToMonday); startOfWeek.setHours(0,0,0,0);
    const endOfWeek = new Date(startOfWeek); endOfWeek.setDate(startOfWeek.getDate() + 7);
    
    const events = getEventsRange(startOfWeek, endOfWeek);
    document.getElementById('week-badge').innerText = `${events.filter(e=>e.extendedProps.completed).length} Completados esta semana`;
    
    let daysData = [0,0,0,0,0,0,0];
    events.forEach(e => {
        if(e.extendedProps.completed) {
            let d = new Date(e.startStr).getDay();
            daysData[d === 0 ? 6 : d - 1]++;
        }
    });
    chartWeekBar.updateSeries([{ name: 'Cumplidos', data: daysData }]);
}

function renderDashMonth() {
    const t = new Date();
    const startOfMonth = new Date(t.getFullYear(), t.getMonth(), 1);
    const endOfMonth = new Date(t.getFullYear(), t.getMonth() + 1, 0, 23, 59, 59);
    
    const events = getEventsRange(startOfMonth, endOfMonth);
    
    // Scatter
    let daily = {};
    events.forEach(e => {
        let day = new Date(e.startStr).getDate();
        if(!daily[day]) daily[day] = { t:0, d:0 };
        daily[day].t++;
        if(e.extendedProps.completed) daily[day].d++;
    });
    let sData = [];
    for(let d in daily) sData.push([ parseInt(d), Math.round((daily[d].d/daily[d].t)*100) ]);
    chartMonthScatter.updateSeries([{ name: '% Cumplido', data: sData }]);

    // Radar
    let hTotals = {};
    habitsConfig.forEach(h => hTotals[h.id] = { name: h.name, v: 0 });
    events.forEach(e => {
        if(e.extendedProps.completed && hTotals[e.extendedProps.habitId]) {
            hTotals[e.extendedProps.habitId].v++;
        }
    });
    
    let radarLabels = [];
    let radarData = [];
    for(let k in hTotals) {
        radarLabels.push(hTotals[k].name);
        radarData.push(hTotals[k].v);
    }
    chartMonthRadar.updateOptions({ labels: radarLabels });
    chartMonthRadar.updateSeries([{ name: 'Veces Cumplido', data: radarData }]);
}

// ==========================================
// 3. AI ANALYZER (ASESOR)
// ==========================================
function generateAIInsights() {
    const events = calendarInstance.getEvents();
    const container = document.getElementById('ai-insights-container');
    container.innerHTML = '';

    if (events.length < 5) {
        container.innerHTML = `
        <div class="col-span-full bg-slate-800/50 border border-slate-700 p-6 rounded-xl text-center">
            <i class="fa-solid fa-hourglass-half text-4xl text-slate-500 mb-4"></i>
            <h3 class="text-white text-lg font-bold">Datos Insuficientes</h3>
            <p class="text-slate-400">El analizador de inteligencia requiere más historial en el calendario para extraer conclusiones y patrones de comportamiento precisos.</p>
        </div>`;
        return;
    }

    // Cálculos de métricas globales
    let dayPerformance = { 1:{t:0,d:0}, 2:{t:0,d:0}, 3:{t:0,d:0}, 4:{t:0,d:0}, 5:{t:0,d:0}, 6:{t:0,d:0}, 0:{t:0,d:0} };
    let habitPerformance = {};
    let timePerformance = { morning: {t:0,d:0}, afternoon: {t:0,d:0}, evening: {t:0,d:0} };

    habitsConfig.forEach(h => habitPerformance[h.id] = { name: h.name, t:0, d:0 });

    events.forEach(e => {
        let date = new Date(e.startStr);
        let dow = date.getDay();
        let hour = date.getHours();
        let done = e.extendedProps.completed;
        
        // Days
        dayPerformance[dow].t++;
        if(done) dayPerformance[dow].d++;

        // Habits
        let hid = e.extendedProps.habitId;
        if(habitPerformance[hid]) {
            habitPerformance[hid].t++;
            if(done) habitPerformance[hid].d++;
        }

        // Times
        let timeKey = hour < 12 ? 'morning' : (hour < 18 ? 'afternoon' : 'evening');
        timePerformance[timeKey].t++;
        if(done) timePerformance[timeKey].d++;
    });

    // 1. Mejor Día
    let bestDayObj = { dow: -1, rate: -1 };
    let worstDayObj = { dow: -1, rate: 101 };
    for(let d in dayPerformance) {
        if(dayPerformance[d].t > 0) {
            let r = dayPerformance[d].d / dayPerformance[d].t;
            if(r > bestDayObj.rate) { bestDayObj.rate = r; bestDayObj.dow = parseInt(d); }
            if(r < worstDayObj.rate) { worstDayObj.rate = r; worstDayObj.dow = parseInt(d); }
        }
    }

    // 2. Hábito crítico
    let worstHabit = { name: '', rate: 101 };
    let bestHabit = { name: '', rate: -1 };
    for(let k in habitPerformance) {
        let hp = habitPerformance[k];
        if(hp.t > 0) {
            let r = hp.d / hp.t;
            if(r < worstHabit.rate) { worstHabit.rate = r; worstHabit.name = hp.name; }
            if(r > bestHabit.rate) { bestHabit.rate = r; bestHabit.name = hp.name; }
        }
    }

    // 3. Rango de horario óptimo
    let bestTime = { key: '', rate: -1 };
    for(let k in timePerformance) {
        let tp = timePerformance[k];
        if(tp.t > 0) {
            let r = tp.d / tp.t;
            if(r > bestTime.rate) { bestTime.rate = r; bestTime.key = k; }
        }
    }
    const timeNames = { morning: 'la mañana', afternoon: 'la tarde', evening: 'la noche' };

    // HTML Rendering Cards
    const createCard = (icon, color, title, desc, suggestion) => `
        <div class="bg-slate-800/80 backdrop-blur border border-slate-700 hover:border-${color}-500/50 transition-colors p-6 rounded-xl relative overflow-hidden group">
            <div class="absolute -right-6 -top-6 w-24 h-24 bg-${color}-500/10 rounded-full group-hover:scale-150 transition-transform duration-500"></div>
            <div class="flex items-center gap-3 mb-4 relative z-10">
                <i class="${icon} text-2xl text-${color}-400"></i>
                <h4 class="text-white font-semibold">${title}</h4>
            </div>
            <p class="text-sm text-slate-300 mb-4 relative z-10">${desc}</p>
            <div class="bg-slate-900/50 border-l-4 border-${color}-500 p-3 rounded-r-lg text-xs text-slate-400 relative z-10">
                <span class="font-bold text-${color}-400 uppercase tracking-wider block mb-1">Recomendación</span>
                ${suggestion}
            </div>
        </div>
    `;

    let html = '';
    
    // Card 1: Hábito Fricción
    if (worstHabit.rate <= 0.5) {
        html += createCard('fa-solid fa-triangle-exclamation', 'rose', 'Fricción Detectada', 
            `Tu hábito "${worstHabit.name}" tiene una tasa de éxito muy baja (${Math.round(worstHabit.rate*100)}%).`, 
            'Considera reducir la meta, hacerlo más fácil, o anclarlo a un hábito que ya dominas.');
    } else {
        html += createCard('fa-solid fa-star', 'emerald', 'Hábitos Dominados', 
            `¡Increíble! Tu hábito "${bestHabit.name}" lidera con ${Math.round(bestHabit.rate*100)}% de éxito.`, 
            'Estás listo para incrementar un poco la dificultad o el tiempo dedicado a este hábito.');
    }

    // Card 2: Análisis de Días
    if(bestDayObj.dow !== -1 && worstDayObj.dow !== -1) {
        let bestDayName = ['Domingos', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábados'][bestDayObj.dow];
        let worstDayName = ['Domingos', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábados'][worstDayObj.dow];
        
        html += createCard('fa-regular fa-calendar-check', 'sky', 'Rendimiento Semanal', 
            `Eres imparable los ${bestDayName} (${Math.round(bestDayObj.rate*100)}%), pero tu disciplina baja los ${worstDayName} (${Math.round(worstDayObj.rate*100)}%).`, 
            `Intenta no programar los hábitos más difíciles los ${worstDayName}. Déjalos para los días en que tienes más energía.`);
    }

    // Card 3: Optimización Horaria
    if(bestTime.key !== '') {
        html += createCard('fa-regular fa-clock', 'amber', 'Cronotipo de Hábitos', 
            `Tu mayor tasa de éxito ocurre durante ${timeNames[bestTime.key]} (${Math.round(bestTime.rate*100)}%).`, 
            `Si tienes un hábito que te cuesta mucho trabajo, asegúrate de programarlo por ${timeNames[bestTime.key]}, cuando tu fuerza de voluntad está al máximo.`);
    }

    container.innerHTML = html;
}


// ==========================================
// 4. TABLA GRID.JS (CONFIGURACIÓN)
// ==========================================
function initGridTable() {
    gridTable = new gridjs.Grid({
        columns: [
            { name: "Color", width: '80px', formatter: (cell) => gridjs.html(`<div style="width:24px; height:24px; border-radius:4px; background:${cell}; margin:auto;"></div>`) },
            { name: "Hábito", width: '250px' },
            { name: "Días Activos", formatter: (cell) => gridjs.html(generateDayBadges(cell)) },
            { name: "Acciones", width: '120px', formatter: (cell, row) => gridjs.html(`<button onclick="deleteConfigHabit('${row.cells[3].data}')" class="text-danger hover:text-rose-400 hover:bg-rose-500/10 px-3 py-1 rounded transition-colors"><i class="fa-solid fa-trash"></i></button>`) }
        ],
        data: getGridData(),
        pagination: { limit: 5 },
        sort: true,
        search: true,
        language: { search: { placeholder: '🔍 Buscar...' }, pagination: { previous: 'Anterior', next: 'Siguiente', showing: 'Mostrando', results: () => 'hábitos' } }
    }).render(document.getElementById("grid-table-container"));
}

function getGridData() {
    return habitsConfig.map(h => [ h.color, h.name, h.activeDays, h.id ]); // index 3 is ID for actions
}

function updateGridTable() {
    gridTable.updateConfig({ data: getGridData() }).forceRender();
}

function generateDayBadges(activeDaysArray) {
    let html = '<div class="flex gap-1 justify-center">';
    for(let d=1; d<=7; d++) {
        let realDow = d === 7 ? 0 : d;
        let isActive = activeDaysArray.includes(realDow);
        html += `<span class="day-badge ${isActive ? 'active' : ''}">${dayLabels[realDow]}</span>`;
    }
    html += '</div>';
    return html;
}

window.deleteConfigHabit = function(id) {
    if(confirm('¿Seguro que deseas eliminar este hábito de la configuración?')) {
        habitsConfig = habitsConfig.filter(h => h.id !== id);
        localStorage.setItem('habitPro_Config', JSON.stringify(habitsConfig));
        updateGridTable();
        if(calendarInstance) updateSidebarEvents(calendarInstance.getDate());
    }
}


// ==========================================
// 5. MODAL NUEVO HÁBITO
// ==========================================
let modalSelectedDays = [1,2,3,4,5]; // default L-V
let modalSelectedColor = palette[0];

window.addNewConfigHabit = function() {
    document.getElementById('habitModal').classList.remove('hidden');
    // Animar entrada
    setTimeout(() => {
        document.getElementById('habitModal').classList.remove('opacity-0');
        document.getElementById('habitModalContent').classList.remove('scale-95');
    }, 10);
}

window.closeModal = function() {
    document.getElementById('habitModal').classList.add('opacity-0');
    document.getElementById('habitModalContent').classList.add('scale-95');
    setTimeout(() => document.getElementById('habitModal').classList.add('hidden'), 300);
}

function setupModalColors() {
    const c = document.getElementById('modal-colors');
    palette.forEach((hex, i) => {
        c.innerHTML += `<button onclick="selectModalColor('${hex}', this)" class="color-btn w-8 h-8 rounded-full focus:outline-none transition-transform hover:scale-110 border-2 border-transparent" style="background:${hex}"></button>`;
    });
    // Select first
    setTimeout(() => selectModalColor(palette[0], document.querySelector('.color-btn')), 50);
}

window.selectModalColor = function(hex, el) {
    modalSelectedColor = hex;
    document.querySelectorAll('.color-btn').forEach(b => {
        b.classList.remove('border-white', 'scale-110', 'shadow-[0_0_10px_rgba(255,255,255,0.5)]');
    });
    el.classList.add('border-white', 'scale-110', 'shadow-[0_0_10px_rgba(255,255,255,0.5)]');
}

function setupModalDays() {
    document.querySelectorAll('.day-toggle').forEach(btn => {
        const d = parseInt(btn.getAttribute('data-day'));
        if(modalSelectedDays.includes(d)) btn.classList.add('bg-primary', 'text-white', 'border-primary');
        
        btn.addEventListener('click', (e) => {
            if(modalSelectedDays.includes(d)) {
                modalSelectedDays = modalSelectedDays.filter(x => x !== d);
                btn.classList.remove('bg-primary', 'text-white', 'border-primary');
            } else {
                modalSelectedDays.push(d);
                btn.classList.add('bg-primary', 'text-white', 'border-primary');
            }
        });
    });
}

window.saveModalHabit = function() {
    const name = document.getElementById('modal-name').value.trim();
    if(!name) return alert("Por favor ingresa un nombre para el hábito.");
    
    habitsConfig.push({
        id: 'h' + Date.now(),
        name: name,
        color: modalSelectedColor,
        activeDays: [...modalSelectedDays]
    });
    
    localStorage.setItem('habitPro_Config', JSON.stringify(habitsConfig));
    updateGridTable();
    if(calendarInstance) updateSidebarEvents(calendarInstance.getDate());
    
    // Limpiar modal
    document.getElementById('modal-name').value = '';
    closeModal();
}


// ==========================================
// 6. SINCRONIZACI�N DIRECTA A GOOGLE SHEETS
// ==========================================
// Pega aqu� la URL que obtienes al desplegar tu Google Apps Script
const GOOGLE_SCRIPT_URL = "https://script.google.com/macros/s/AKfycby3PEhqc0n0iWwTbNUvtc9G1K9tM_JT5gSN_zztJkzzTQK1OHLKlDAt3zQhXUdgWKd1/exec";

window.syncToSheets = function() {
    if(GOOGLE_SCRIPT_URL === "AQUI_TU_URL_DE_APPS_SCRIPT" || GOOGLE_SCRIPT_URL.trim() === "") {
        alert("ATENCI�N: Debes colocar la URL de tu Google Apps Script en el archivo app.js (variable GOOGLE_SCRIPT_URL) para que funcione la sincronizaci�n.");
        return;
    }

    const btn = document.getElementById('sync-btn');
    const originalHtml = btn.innerHTML;
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin mr-1"></i> Sincronizando...';
    btn.disabled = true;

    // Extraemos la agenda actual del calendario
    const eventsToSync = calendarInstance.getEvents().map(e => {
        return {
            title: e.title,
            start: e.startStr,
            end: e.endStr,
            extendedProps: e.extendedProps
        };
    });

    fetch(GOOGLE_SCRIPT_URL, {
        method: 'POST',
        mode: 'no-cors', // Evita bloqueos de CORS del navegador al enviar a Google Script
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(eventsToSync)
    })
    .then(() => {
        alert("��xito! Tu agenda ha sido enviada a Google Sheets (pesta�a: cronograma_2026).");
    })
    .catch(err => {
        alert("Hubo un error de conexi�n al intentar enviar los datos.");
        console.error(err);
    })
    .finally(() => {
        btn.innerHTML = originalHtml;
        btn.disabled = false;
    });
}

