// ==========================================
// ESTADO GLOBAL Y DATOS
// ==========================================
const palette = ["#6366f1", "#10b981", "#f59e0b", "#f43f5e", "#0ea5e9", "#8b5cf6", "#ec4899", "#14b8a6"];
const dayLabels = ['D', 'L', 'M', 'X', 'J', 'V', 'S'];

let habitsConfig = [
    { id: 'h1', name: "Meditar", activeDays: [1,2,3,4,5], color: palette[5] },
    { id: 'h2', name: "Ejercicio", activeDays: [1,3,5], color: palette[1] },
    { id: 'h3', name: "Lectura", activeDays: [0,1,2,3,4,5,6], color: palette[0] }
];

let calendarEvents = [];
let calendarInstance = null;
let gridTable = null;
let chartDayRadial, chartDayTimeline, chartWeekBar, chartMonthScatter, chartMonthRadar;

const isMobile = window.innerWidth < 768;

const savedConfig = localStorage.getItem('habitPro_Config');
if (savedConfig) habitsConfig = JSON.parse(savedConfig);
const savedEvents = localStorage.getItem('habitPro_Events');
if (savedEvents) calendarEvents = JSON.parse(savedEvents);

// ==========================================
// INICIALIZACIÓN
// ==========================================
document.addEventListener('DOMContentLoaded', () => {
    updateHeaderDate();
    initFullCalendar();
    initGridTable();
    initApexCharts();
    setupModalColors();
    setupModalDays();
});

function updateHeaderDate() {
    const options = { weekday: 'long', year: 'numeric', month: 'long', day: 'numeric' };
    document.getElementById('header-date').innerText = new Date().toLocaleDateString('es-ES', options);
}

// NAVEGACIÓN ADAPTATIVA
window.switchTab = function(tabId) {
    // Desktop Nav
    document.querySelectorAll('.nav-item').forEach(el => {
        if(el.getAttribute('data-tab') === tabId) {
            el.classList.add('active', 'bg-slate-700/50', 'text-white', 'border-l-4', 'border-primary');
            el.classList.remove('text-slate-300', 'border-transparent');
            document.getElementById('header-title').innerText = el.innerText.trim();
        } else {
            el.classList.remove('active', 'bg-slate-700/50', 'text-white', 'border-l-4', 'border-primary');
            el.classList.add('text-slate-300', 'border-transparent');
        }
    });

    // Mobile Nav
    document.querySelectorAll('.mobile-nav-item').forEach(el => {
        if(el.getAttribute('data-tab') === tabId) {
            el.classList.add('active', 'text-primary');
            el.classList.remove('text-slate-400');
            // Extract text from mobile nav to set header if desktop nav is hidden
            if(isMobile) document.getElementById('header-title').innerText = el.innerText.trim();
        } else {
            el.classList.remove('active', 'text-primary');
            el.classList.add('text-slate-400');
        }
    });

    // Content Display
    document.querySelectorAll('.tab-content').forEach(el => {
        el.classList.add('hidden');
        el.classList.remove('block');
    });
    const target = document.getElementById(tabId);
    target.classList.remove('hidden');
    target.classList.add('block');

    // Chart/Render Triggers
    if(tabId === 'tab-calendar' && calendarInstance) {
        calendarInstance.render();
        updateSidebarEvents(calendarInstance.getDate());
    } else if(tabId === 'tab-dash-day') renderDashDay();
    else if(tabId === 'tab-dash-week') renderDashWeek();
    else if(tabId === 'tab-dash-month') renderDashMonth();
    else if(tabId === 'tab-ai-analyzer') generateAIInsights();
}

// ==========================================
// 1. FULLCALENDAR & DRAG/DROP
// ==========================================
function initFullCalendar() {
    const containerEl = document.getElementById('external-events');
    const calendarEl = document.getElementById('calendar');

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
        headerToolbar: { 
            left: isMobile ? 'prev,next' : 'prev,next today', 
            center: 'title', 
            right: isMobile ? 'timeGridDay' : 'timeGridDay,timeGridWeek' 
        },
        slotMinTime: '05:00:00',
        slotMaxTime: '24:00:00',
        allDaySlot: false,
        editable: true,
        droppable: true,
        dragScroll: true,
        longPressDelay: 250,
        eventLongPressDelay: 250,
        selectLongPressDelay: 250,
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
                info.event.setProp('backgroundColor', '#10b981');
                info.event.setProp('borderColor', '#10b981');
                if(!info.event.title.includes('✓')) info.event.setProp('title', '✓ ' + info.event.title);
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
    
    calendarInstance.getEvents().forEach(evt => {
        if(evt.extendedProps.completed) {
            evt.setProp('backgroundColor', '#10b981');
            evt.setProp('borderColor', '#10b981');
            if(!evt.title.includes('✓')) evt.setProp('title', '✓ ' + evt.title);
        }
    });
}

function saveEvents() {
    const events = calendarInstance.getEvents().map(e => ({
        id: e.id, title: e.title, start: e.startStr, end: e.endStr,
        backgroundColor: e.backgroundColor, borderColor: e.borderColor,
        extendedProps: e.extendedProps
    }));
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
            el.className = 'external-event text-xs md:text-sm xl:mb-2 xl:block inline-block mr-2 mb-2 px-3 py-2';
            el.innerText = h.name;
            el.style.backgroundColor = h.color;
            el.setAttribute('data-habit-id', h.id);
            
            // Lógica de "Toque" para añadir en móviles sin arrastrar
            el.addEventListener('click', function() {
                if (isMobile) {
                    let addTime = new Date(calendarInstance.getDate());
                    let currentHour = new Date().getHours();
                    addTime.setHours(currentHour);
                    if(addTime < new Date()) { addTime.setHours(currentHour + 1); }
                    
                    calendarInstance.addEvent({
                        id: 'evt_' + Date.now(),
                        title: h.name,
                        start: addTime.toISOString(),
                        end: new Date(addTime.getTime() + 30*60000).toISOString(),
                        backgroundColor: h.color,
                        borderColor: h.color,
                        extendedProps: { habitId: h.id, completed: false, originalColor: h.color }
                    });
                    saveEvents();
                    updateSidebarEvents(calendarInstance.getDate());
                    
                    let toast = document.createElement('div');
                    toast.className = 'fixed top-4 left-1/2 transform -translate-x-1/2 bg-slate-800 text-white px-4 py-2 rounded-lg shadow-xl z-50 text-xs border border-slate-700 animate-fade-in';
                    toast.innerText = `Agregado a las ${addTime.getHours()}:00. Mantén presionado para moverlo.`;
                    document.body.appendChild(toast);
                    setTimeout(() => toast.remove(), 3000);
                }
            });

            container.appendChild(el);
            added++;
        }
    });
    
    if(added === 0) {
        container.innerHTML = `
        <div class="text-center p-3 rounded-lg bg-emerald-500/10 border border-emerald-500/30">
            <i class="fa-solid fa-check-double text-emerald-400 text-2xl mb-1"></i>
            <p class="text-emerald-400 font-medium text-xs">Agenda limpia.</p>
        </div>`;
    }
}

window.clearCalendar = function() {
    if(confirm('¿Eliminar todos los eventos programados?')) {
        calendarInstance.removeAllEvents();
        saveEvents();
        updateSidebarEvents(calendarInstance.getDate());
    }
}

// ==========================================
// 2. APEXCHARTS
// ==========================================
const commonChartOptions = {
    chart: { background: 'transparent', toolbar: { show: false }, animations: { enabled: true, easing: 'easeinout', speed: 800 } },
    theme: { mode: 'dark' },
    grid: { borderColor: '#334155', strokeDashArray: 4 }
};

function initApexCharts() {
    chartDayRadial = new ApexCharts(document.querySelector("#dayRadialChart"), {
        ...commonChartOptions,
        series: [0], chart: { type: 'radialBar', height: isMobile ? 200 : 250 },
        plotOptions: { radialBar: { hollow: { size: '65%' }, track: { background: '#1e293b' }, dataLabels: { value: { color: '#fff', fontSize: isMobile?'20px':'30px' } } } },
        labels: ['Progreso'], colors: ['#10b981']
    });
    chartDayRadial.render();

    chartDayTimeline = new ApexCharts(document.querySelector("#dayTimelineChart"), {
        ...commonChartOptions,
        series: [{ data: [] }], chart: { type: 'rangeBar', height: isMobile ? 200 : 250 },
        plotOptions: { bar: { horizontal: true } }, xaxis: { type: 'datetime' }, tooltip: { x: { format: 'HH:mm' } }
    });
    chartDayTimeline.render();

    chartWeekBar = new ApexCharts(document.querySelector("#weekBarChart"), {
        ...commonChartOptions,
        series: [{ name: 'Cumplidos', data: [] }], chart: { type: 'bar', height: "100%" },
        plotOptions: { bar: { borderRadius: 4, columnWidth: '60%' } }, colors: ['#6366f1'],
        xaxis: { categories: ['Lun', 'Mar', 'Mié', 'Jue', 'Vie', 'Sáb', 'Dom'], labels: { style: { fontSize: isMobile?'10px':'12px' } } },
        yaxis: { labels: { formatter: (val) => Math.floor(val) } }
    });
    chartWeekBar.render();

    chartMonthScatter = new ApexCharts(document.querySelector("#monthScatterChart"), {
        ...commonChartOptions,
        series: [{ name: 'Éxito', data: [] }], chart: { type: 'scatter', height: "100%", zoom: { enabled: false } },
        colors: ['#f59e0b'],
        xaxis: { type: 'numeric', min: 1, max: 31, tickAmount: isMobile ? 5 : 10, title: { text: 'Día' } },
        yaxis: { min: 0, max: 100, title: { text: '% Cumplido' } },
        markers: { size: isMobile ? 4 : 6, hover: { sizeOffset: 3 } }
    });
    chartMonthScatter.render();
    
    chartMonthRadar = new ApexCharts(document.querySelector("#monthRadarChart"), {
        ...commonChartOptions,
        series: [{ name: 'Completados', data: [] }], chart: { type: 'radar', height: "100%" },
        labels: [], stroke: { width: 2 }, fill: { opacity: 0.2 }, markers: { size: 4 }, colors: ['#8b5cf6'],
        xaxis: { labels: { style: { fontSize: isMobile?'9px':'12px' } } }
    });
    chartMonthRadar.render();
}

function getEventsRange(start, end) {
    return calendarInstance.getEvents().filter(e => {
        let d = new Date(e.startStr); return d >= start && d <= end;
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

    let timelineData = events.map(e => ({
        x: e.title.replace('✓ ', ''),
        y: [new Date(e.startStr).getTime(), new Date(e.endStr || e.startStr).getTime() + (30*60000)],
        fillColor: e.extendedProps.completed ? '#10b981' : e.extendedProps.originalColor
    }));
    chartDayTimeline.updateSeries([{ data: timelineData }]);
}

function renderDashWeek() {
    const t = new Date();
    const distanceToMonday = t.getDay() === 0 ? 6 : t.getDay() - 1;
    const startOfWeek = new Date(t); startOfWeek.setDate(t.getDate() - distanceToMonday); startOfWeek.setHours(0,0,0,0);
    const endOfWeek = new Date(startOfWeek); endOfWeek.setDate(startOfWeek.getDate() + 7);
    
    const events = getEventsRange(startOfWeek, endOfWeek);
    document.getElementById('week-badge').innerText = `${events.filter(e=>e.extendedProps.completed).length} Completados`;
    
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

    let hTotals = {};
    habitsConfig.forEach(h => hTotals[h.id] = { name: h.name, v: 0 });
    events.forEach(e => {
        if(e.extendedProps.completed && hTotals[e.extendedProps.habitId]) {
            hTotals[e.extendedProps.habitId].v++;
        }
    });
    
    let radarLabels = [], radarData = [];
    for(let k in hTotals) { radarLabels.push(hTotals[k].name); radarData.push(hTotals[k].v); }
    chartMonthRadar.updateOptions({ labels: radarLabels });
    chartMonthRadar.updateSeries([{ name: 'Veces Cumplido', data: radarData }]);
}

// ==========================================
// 3. AI ANALYZER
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
            <p class="text-slate-400 text-sm">Registra más eventos para que la IA extraiga patrones.</p>
        </div>`;
        return;
    }

    let dayPerformance = { 1:{t:0,d:0}, 2:{t:0,d:0}, 3:{t:0,d:0}, 4:{t:0,d:0}, 5:{t:0,d:0}, 6:{t:0,d:0}, 0:{t:0,d:0} };
    let habitPerformance = {};
    let timePerformance = { morning: {t:0,d:0}, afternoon: {t:0,d:0}, evening: {t:0,d:0} };
    habitsConfig.forEach(h => habitPerformance[h.id] = { name: h.name, t:0, d:0 });

    events.forEach(e => {
        let date = new Date(e.startStr); let dow = date.getDay(); let hour = date.getHours(); let done = e.extendedProps.completed;
        dayPerformance[dow].t++; if(done) dayPerformance[dow].d++;
        let hid = e.extendedProps.habitId;
        if(habitPerformance[hid]) { habitPerformance[hid].t++; if(done) habitPerformance[hid].d++; }
        let timeKey = hour < 12 ? 'morning' : (hour < 18 ? 'afternoon' : 'evening');
        timePerformance[timeKey].t++; if(done) timePerformance[timeKey].d++;
    });

    let bestDayObj = { dow: -1, rate: -1 }, worstDayObj = { dow: -1, rate: 101 };
    for(let d in dayPerformance) {
        if(dayPerformance[d].t > 0) {
            let r = dayPerformance[d].d / dayPerformance[d].t;
            if(r > bestDayObj.rate) { bestDayObj.rate = r; bestDayObj.dow = parseInt(d); }
            if(r < worstDayObj.rate) { worstDayObj.rate = r; worstDayObj.dow = parseInt(d); }
        }
    }

    let worstHabit = { name: '', rate: 101 }, bestHabit = { name: '', rate: -1 };
    for(let k in habitPerformance) {
        let hp = habitPerformance[k];
        if(hp.t > 0) {
            let r = hp.d / hp.t;
            if(r < worstHabit.rate) { worstHabit.rate = r; worstHabit.name = hp.name; }
            if(r > bestHabit.rate) { bestHabit.rate = r; bestHabit.name = hp.name; }
        }
    }

    let bestTime = { key: '', rate: -1 };
    for(let k in timePerformance) {
        if(timePerformance[k].t > 0) {
            let r = timePerformance[k].d / timePerformance[k].t;
            if(r > bestTime.rate) { bestTime.rate = r; bestTime.key = k; }
        }
    }
    const timeNames = { morning: 'mañana', afternoon: 'tarde', evening: 'noche' };

    const createCard = (icon, color, title, desc, suggestion) => `
        <div class="bg-slate-800/80 backdrop-blur border border-slate-700 hover:border-${color}-500/50 transition-colors p-4 md:p-6 rounded-xl relative overflow-hidden group">
            <div class="absolute -right-6 -top-6 w-24 h-24 bg-${color}-500/10 rounded-full group-hover:scale-150 transition-transform duration-500"></div>
            <div class="flex items-center gap-3 mb-3 md:mb-4 relative z-10">
                <i class="${icon} text-xl md:text-2xl text-${color}-400"></i>
                <h4 class="text-white font-semibold text-sm md:text-base">${title}</h4>
            </div>
            <p class="text-xs md:text-sm text-slate-300 mb-4 relative z-10">${desc}</p>
            <div class="bg-slate-900/50 border-l-4 border-${color}-500 p-2 md:p-3 rounded-r-lg text-xs text-slate-400 relative z-10">
                <span class="font-bold text-${color}-400 uppercase tracking-wider block mb-1 text-[10px] md:text-xs">Sugerencia</span>
                ${suggestion}
            </div>
        </div>
    `;

    let html = '';
    if (worstHabit.rate <= 0.5 && worstHabit.name) {
        html += createCard('fa-solid fa-triangle-exclamation', 'rose', 'Fricción Detectada', `Tu hábito "${worstHabit.name}" tiene muy bajo éxito (${Math.round(worstHabit.rate*100)}%).`, 'Reduce la dificultad o el tiempo de este hábito para generar constancia.');
    } else if (bestHabit.name) {
        html += createCard('fa-solid fa-star', 'emerald', 'Hábito Dominado', `"${bestHabit.name}" lidera con ${Math.round(bestHabit.rate*100)}% de éxito.`, 'Estás listo para incrementar la dificultad o duración de este hábito.');
    }

    if(bestDayObj.dow !== -1 && worstDayObj.dow !== -1) {
        let dn = ['Domingos', 'Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábados'];
        html += createCard('fa-regular fa-calendar-check', 'sky', 'Flujo Semanal', `Brillas los ${dn[bestDayObj.dow]} (${Math.round(bestDayObj.rate*100)}%), pero decaes los ${dn[worstDayObj.dow]} (${Math.round(worstDayObj.rate*100)}%).`, `Evita programar tareas muy pesadas los ${dn[worstDayObj.dow]}.`);
    }

    if(bestTime.key !== '') {
        html += createCard('fa-regular fa-clock', 'amber', 'Tu Cronotipo', `Rindes mejor en la ${timeNames[bestTime.key]} (${Math.round(bestTime.rate*100)}%).`, `Programa tus hábitos más difíciles durante la ${timeNames[bestTime.key]}.`);
    }

    container.innerHTML = html;
}

// ==========================================
// 4. TABLA GRID.JS (CONFIGURACIÓN)
// ==========================================
function initGridTable() {
    gridTable = new gridjs.Grid({
        columns: [
            { name: "Color", width: '60px', formatter: (c) => gridjs.html(`<div style="width:20px;height:20px;border-radius:4px;background:${c};margin:auto;"></div>`) },
            { name: "Hábito" },
            { name: "Días Activos", formatter: (c) => gridjs.html(generateDayBadges(c)) },
            { name: "Acciones", width: '90px', formatter: (c, row) => gridjs.html(`<button onclick="deleteConfigHabit('${row.cells[3].data}')" class="text-danger hover:text-rose-400 hover:bg-rose-500/10 px-2 py-1 rounded transition-colors"><i class="fa-solid fa-trash"></i></button>`) }
        ],
        data: getGridData(),
        pagination: { limit: 5 }, sort: true, search: true,
        language: { search: { placeholder: 'Buscar...' }, pagination: { previous: '<', next: '>', showing: 'Viendo', results: () => 'habs' } }
    }).render(document.getElementById("grid-table-container"));
}

function getGridData() { return habitsConfig.map(h => [ h.color, h.name, h.activeDays, h.id ]); }
function updateGridTable() { gridTable.updateConfig({ data: getGridData() }).forceRender(); }
function generateDayBadges(arr) {
    let html = '<div class="flex gap-1 justify-center flex-wrap">';
    for(let d=1; d<=7; d++) {
        let rDow = d===7 ? 0 : d;
        html += `<span class="day-badge ${arr.includes(rDow) ? 'active' : ''}">${dayLabels[rDow]}</span>`;
    }
    html += '</div>'; return html;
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
let modalSelectedDays = [1,2,3,4,5];
let modalSelectedColor = palette[0];

window.addNewConfigHabit = function() {
    document.getElementById('habitModal').classList.remove('hidden');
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
    palette.forEach((hex) => {
        c.innerHTML += `<button onclick="selectModalColor('${hex}', this)" class="color-btn w-6 h-6 md:w-8 md:h-8 rounded-full focus:outline-none transition-transform hover:scale-110 border-2 border-transparent" style="background:${hex}"></button>`;
    });
    setTimeout(() => selectModalColor(palette[0], document.querySelector('.color-btn')), 50);
}

window.selectModalColor = function(hex, el) {
    modalSelectedColor = hex;
    document.querySelectorAll('.color-btn').forEach(b => b.classList.remove('border-white', 'scale-110', 'shadow-[0_0_10px_rgba(255,255,255,0.5)]'));
    el.classList.add('border-white', 'scale-110', 'shadow-[0_0_10px_rgba(255,255,255,0.5)]');
}

function setupModalDays() {
    document.querySelectorAll('.day-toggle').forEach(btn => {
        const d = parseInt(btn.getAttribute('data-day'));
        if(modalSelectedDays.includes(d)) btn.classList.add('bg-primary', 'text-white', 'border-primary');
        btn.addEventListener('click', () => {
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
    if(!name) return alert("Ingresa un nombre para el hábito.");
    habitsConfig.push({ id: 'h' + Date.now(), name: name, color: modalSelectedColor, activeDays: [...modalSelectedDays] });
    localStorage.setItem('habitPro_Config', JSON.stringify(habitsConfig));
    updateGridTable();
    if(calendarInstance) updateSidebarEvents(calendarInstance.getDate());
    document.getElementById('modal-name').value = '';
    closeModal();
}

// ==========================================
// 6. SINCRONIZACIÓN DIRECTA A GOOGLE SHEETS
// ==========================================
const GOOGLE_SCRIPT_URL = "AQUI_TU_URL_DE_APPS_SCRIPT";

window.syncToSheets = function() {
    if(GOOGLE_SCRIPT_URL === "AQUI_TU_URL_DE_APPS_SCRIPT" || GOOGLE_SCRIPT_URL.trim() === "") {
        alert("ATENCIÓN: Debes colocar la URL de tu Google Apps Script en el archivo app.js (variable GOOGLE_SCRIPT_URL) para que funcione la sincronización.");
        return;
    }

    const btn = document.getElementById('sync-btn');
    const originalHtml = btn.innerHTML;
    btn.innerHTML = '<i class="fa-solid fa-spinner fa-spin md:mr-1"></i> <span class="hidden md:inline">Sincronizando...</span>';
    btn.disabled = true;

    const eventsToSync = calendarInstance.getEvents().map(e => ({
        title: e.title, start: e.startStr, end: e.endStr, extendedProps: e.extendedProps
    }));

    fetch(GOOGLE_SCRIPT_URL, {
        method: 'POST', mode: 'no-cors',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(eventsToSync)
    }).then(() => alert("¡Éxito! Tu agenda ha sido enviada a Google Sheets (pestaña: cronograma_2026)."))
    .catch(err => { alert("Hubo un error de conexión al intentar enviar los datos."); console.error(err); })
    .finally(() => { btn.innerHTML = originalHtml; btn.disabled = false; });
}
