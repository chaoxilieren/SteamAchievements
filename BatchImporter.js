// ==UserScript==
// @name         Steam Achievements Batch Importer
// @namespace    http://steamworks.example
// @version      1.0
// @description  读取CSV文件批量添加Steam新成就，图片暂时无法自动上传
// @author       hah
// @match        https://partner.steamgames.com/apps/achievements/*
// @require      https://cdnjs.cloudflare.com/ajax/libs/PapaParse/5.3.0/papaparse.min.js
// @grant        GM_addStyle
// @grant        GM_setValue
// @grant        GM_getValue
// ==/UserScript==

(function() {
    'use strict';

    // 添加界面控件
    const injectUI = () => {
        const toolbar = document.querySelector('.AdminPageContent');
        if (!toolbar) return;

        const template = `
            <div id="batchContainer" style="margin-top:15px; border:1px solid #5c7e10; padding:10px; background:#1a1a1a;">
                <h3>批量导入成就</h3>
                <input type="file" id="csvFile" accept=".csv">
                <button id="parseBtn">解析CSV</button>
                <button id="submitBtn" disabled style="background:#5c7e10;">批量提交</button>
                <a id="templateLink" href="#" style="color:#67c1f5;">下载CSV模板</a>
                <div id="progressStatus"></div>
            </div>
        `;
        toolbar.insertAdjacentHTML('afterend', template);

        // 模板生成器
        document.getElementById('templateLink').addEventListener('click', (e) => {
            e.preventDefault();
            const csvContent = "sn,name,desc,progress,min,max,icon\nA110,ProgressText_Name_19,ProgressText_Desc_19,1,2,3,icon_example.png";
            const blob = new Blob([csvContent], { type: 'text/csv' });
            const url = URL.createObjectURL(blob);
            const link = document.createElement('a');
            link.href = url;
            link.download = 'steam_achievements_template.csv';
            link.click();
        });
    };

    // 解析CSV并验证
    const parseCSV = (file) => {
        return new Promise((resolve) => {
            Papa.parse(file, {
                header: true,
                skipEmptyLines: true,
                complete: (results) => {
                    const requiredFields = ['API名称', '显示名称(英文)', '描述(英文)'];
                    if (results.data.length === 0 || !requiredFields.every(field => results.meta.fields.includes(field))) {
                        alert("CSV格式错误：必须包含API名称、显示名称(英文)、描述(英文)列");
                        return;
                    }
                    resolve(results.data);
                }
            });
        });
    };

    // 自动化表单填充
    const fillAchievementForm = (preIndex,data) => {
        return new Promise((resolve) => {

            // 等待表单加载
            setTimeout(() => {
                const form = document.querySelector('#achievementTable');
                console.log(form)
                if (!form) return;
                console.log(data['sn'])
                console.log(preIndex)
                // 填充字段
                let apiname = `ach2_${preIndex}_apiname`;
                console.log(apiname)
                console.log(form.querySelector(`#ach2_${preIndex}_apiname`))
                form.querySelector(`#ach2_${preIndex}_apiname`).value = data['sn'];

                form.querySelector(`#ach2_${preIndex}_progress`).value = data['progress'];
                form.querySelector(`#ach2_${preIndex}_minval`).value = data['min'];
                form.querySelector(`#ach2_${preIndex}_maxval`).value = data['max'];

                // 获取表单内所有非隐藏的 input 元素（非 type="hidden"）
                const visibleNames = form.querySelectorAll(`#ach2_${preIndex}_displayname input:not([type="hidden"])`);

                // 遍历并赋值（示例：统一赋值为 "Default Text"）
                visibleNames.forEach(input => {
                    input.value = data['name'];
                });

                 // 获取表单内所有非隐藏的 input 元素（非 type="hidden"）
                const visibleDescs = form.querySelectorAll(`#ach2_${preIndex}_description input:not([type="hidden"])`);

                // 遍历并赋值（示例：统一赋值为 "Default Text"）
                visibleDescs.forEach(input => {
                    input.value = data['desc'];
                });

                // 处理图标（需提前上传）
                if (data['图标路径']) {
                    const iconInput = form.querySelector('input[type="file"]');
                    const fileList = new DataTransfer();
                    // 模拟文件选择（实际需用户手动上传或使用Steamworks API）
                }
                resolve();
            }, 500);
        });
    };

    function delay(ms) {
        return new Promise(resolve => setTimeout(resolve, ms));
    }

    function findMinIdNumber(prefix = "ach2_", suffix = "_apiname") {
        const selector = `input[id^="${prefix}"][id$="${suffix}"]`;
        const elements = document.querySelectorAll(selector);

        if (elements.length === 0) return null;

        const numbers = Array.from(elements).map(el => {
            const id = el.id;
            const numMatch = id.slice(prefix.length).match(/^\d+/);
            return numMatch ? parseInt(numMatch[0]) : Infinity;
        });

        return Math.min(...numbers);
    }

    // 主流程
    document.addEventListener('click', async (e) => {
        if (e.target.id === 'parseBtn') {
            const file = document.getElementById('csvFile').files[0];
            if (!file) return alert("请选择CSV文件");

            // 使用Promise确保异步解析完成
            const achievements = await new Promise((resolve) => {
                Papa.parse(file, {
                    header: true,
                    skipEmptyLines: true,
                    complete: (results) => {
                        // 强制转换为数组，即使解析失败也返回空数组
                        resolve(Array.isArray(results.data) ? results.data : []);
                    }
                });
            });

            // 修改2：存储前序列化数据
            GM_setValue('batchData', JSON.stringify(achievements));
            console.log(achievements)
            document.getElementById('submitBtn').disabled = false;
            document.getElementById('progressStatus').innerHTML = `已加载${achievements.length}条成就数据`;
        }

        if (e.target.id === 'submitBtn') {
            // 修改3：读取时解析JSON并校验类型
            const rawData = GM_getValue('batchData', '[]');
            const achievements = JSON.parse(rawData);

            // 防御：若非数组则转换为空数组
            if (!Array.isArray(achievements)) {
                console.error("achievements格式错误，重置为空数组");
                achievements = [];
            }
            console.log(achievements)


            // 点击添加成就按钮
             for (var i = 0; i < achievements.length; i++) {
                 // 通过特征选择器获取元素（根据 class 和 value）
                 const button = document.querySelector('input.btn_darkblue_white_innerfade[value="新成就"]');
                 if (button) {
                     button.click(); // 触发点击事件，执行 PerformNewAchievement(3588780)
                 } else {
                     console.error('未找到按钮元素');
                 }

                 await delay(2000);
             }

           var preIndex = findMinIdNumber();
           console.log(preIndex)

            for (const [index, achievement] of  Object.entries(achievements)) {
                document.getElementById('progressStatus').innerHTML = `添加中 (${parseInt(index, 10)+1}/${achievements.length})：${achievement['sn']}`;
                await fillAchievementForm(preIndex,achievement);
                preIndex++;
                console.log(preIndex);
                // 此处需手动点击保存按钮（因安全策略限制自动提交）
                //alert("请手动点击成就表单的【保存】按钮！");
            }
        }
    });

    // 初始化
    setTimeout(injectUI, 3000); // 等待Steamworks页面加载
})();
